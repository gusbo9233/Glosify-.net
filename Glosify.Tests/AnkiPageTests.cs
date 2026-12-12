using System.Net;
using System.Net.Http.Json;
using System.Security.Claims;
using Glosify.Contracts;
using AnkiReview = Glosify.Contracts.AnkiReview;
using Glosify.Controllers;
using Glosify.Data;
using Glosify.Models;
using Glosify.Models.Entities;
using Glosify.Models.ViewModels;
using Glosify.Services.Abuse;
using Glosify.Services.Anki;
using Glosify.Services.Language;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Authorization.Policy;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Hosting;
using Xunit;

namespace Glosify.Tests;

public sealed class AnkiPageTests : IDisposable
{
    private const string UserId = "anki-page-user";
    private readonly WebApplicationFactory<Program> _factory;
    private readonly HttpClient _client;
    private readonly ItemsFormCapture _formCapture = new();

    public AnkiPageTests()
    {
        var database = Guid.NewGuid().ToString();
        _factory = new WebApplicationFactory<Program>().WithWebHostBuilder(builder =>
        {
            builder.UseEnvironment("Testing");
            builder.ConfigureTestServices(services =>
            {
                services.Configure<MvcOptions>(options => options.Filters.Add(_formCapture));
                // The test seeds accounting readiness; avoid racing the background backfill.
                foreach (var registration in services.Where(service => service.ServiceType == typeof(IHostedService)
                    && service.ImplementationType == typeof(ResourceMaintenanceService)).ToArray())
                    services.Remove(registration);
                services.RemoveAll<DbContextOptions<GlosifyContext>>();
                services.RemoveAll<IDbContextOptionsConfiguration<GlosifyContext>>();
                services.AddDbContext<GlosifyContext>(options => options.UseInMemoryDatabase(database));
                services.RemoveAll<ILanguageContext>();
                services.AddSingleton<ILanguageContext, FixedLanguageContext>();
                services.RemoveAll<IPolicyEvaluator>();
                services.AddSingleton<IPolicyEvaluator, AuthenticatedPolicyEvaluator>();
            });
        });
        _client = _factory.CreateClient(new WebApplicationFactoryClientOptions { AllowAutoRedirect = false });
    }

    [Theory]
    [InlineData(1023, 0)]
    [InlineData(2000, 0)]
    [InlineData(0, 2000)]
    [InlineData(1000, 1000)]
    public async Task Items_binds_supported_batches_with_antiforgery_and_timezone(int addCount, int removeCount)
    {
        var quizId = await SeedAsync();
        _formCapture.CaptureOnly = true;
        var keys = Enumerable.Range(0, addCount + removeCount).Select(i => $"words:{quizId}:word-{i}").ToList();
        await _client.SetWebAntiforgeryAsync();
        var response = await _client.PutAsJsonAsync("/api/web/anki/items", new
        {
            Add = keys.Take(addCount), Remove = keys.Skip(addCount), TimeZoneId = "Europe/Stockholm",
        });

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        var bound = Assert.IsType<SaveAnkiItemsForm>(_formCapture.Form);
        Assert.Equal(keys.Take(addCount), bound.Add);
        Assert.Equal(keys.Skip(addCount), bound.Remove);
        Assert.Equal("Europe/Stockholm", bound.TimeZoneId);
        Assert.True(_formCapture.ModelStateValid);
    }

    private async Task<AnkiLibrary> LibraryAsync(string query = "") =>
        Assert.IsType<AnkiLibrary>(await _client.GetFromJsonAsync<AnkiLibrary>("/api/web/anki" + query));

    private async Task<AnkiReview> StudyAsync(string query = "") =>
        Assert.IsType<AnkiReview>(await _client.GetFromJsonAsync<AnkiReview>("/api/web/anki/study" + query));

    [Fact]
    public async Task Retrying_a_rating_acknowledges_only_the_original_review()
    {
        var quizId = await SeedAsync();
        await _client.SetWebAntiforgeryAsync();
        var link = await _client.PostAsJsonAsync("/api/web/anki/quizzes", new { QuizId = quizId });
        Assert.Equal(HttpStatusCode.NoContent, link.StatusCode);
        var current = await StudyAsync();
        var card = Assert.IsType<AnkiStudyCard>(current.State.Card);
        var revealed = await StudyAsync($"?cardId={card.CardId}");
        var request = new { card.CollectionId, card.CardId, card.RowVersion, revealed.ClientToken,
            Rating = "good", DurationMilliseconds = 750 };

        const string endpoint = "/api/web/anki/rate";
        Assert.Equal(HttpStatusCode.NoContent, (await _client.PostAsJsonAsync(endpoint, request)).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await _client.PostAsJsonAsync(endpoint, request)).StatusCode);
        var conflict = await _client.PostAsJsonAsync(endpoint, request with { Rating = "again" });
        await conflict.AssertProblemAsync(HttpStatusCode.Conflict);

        await using var scope = _factory.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<GlosifyContext>();
        Assert.Equal("good", (await db.AnkiReviews.SingleAsync()).Rating);
        Assert.Equal(1, (await db.AnkiCards.SingleAsync(c => c.Id == card.CardId)).ReviewCount);
    }

    [Fact]
    public async Task Adding_a_quiz_links_the_selected_items_and_makes_both_directions_available()
    {
        var quizId = await SeedAsync();
        await _client.SetWebAntiforgeryAsync();
        var response = await _client.PostAsJsonAsync("/api/web/anki/quizzes", new { QuizId = quizId, TimeZoneId = "Europe/Stockholm" });

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        Assert.Null(response.Headers.Location);
        var library = await LibraryAsync($"?quizId={quizId}");
        Assert.True(library.HasCards);
        Assert.Equal(quizId, library.SelectedQuizId);
        Assert.True(Assert.Single(library.Quizzes).Linked);
        Assert.True(Assert.Single(library.Items).InAnki);
        Assert.NotNull((await StudyAsync()).State.Card);
        await using var scope = _factory.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<GlosifyContext>();
        Assert.Equal(2, await db.AnkiCards.CountAsync(card => card.IsActive));
        var removed = await _client.DeleteAsync($"/api/web/anki/quizzes/{quizId}");
        Assert.Equal(HttpStatusCode.NoContent, removed.StatusCode);
        Assert.False(Assert.Single((await LibraryAsync()).Quizzes).Linked);
        Assert.False((await LibraryAsync()).HasCards);
    }

    [Fact]
    public async Task Picker_returns_searched_membership_after_add_and_remove()
    {
        var quizId = await SeedAsync();
        await _client.SetWebAntiforgeryAsync();
        var query = $"?quizId={quizId}&search=dom";
        Assert.False(Assert.Single((await LibraryAsync(query)).Items).InAnki);
        foreach (var change in new[] { "Add", "Remove" })
        {
            var response = await _client.PutAsJsonAsync("/api/web/anki/items", new Dictionary<string, string[]>
            {
                [change] = [$"words:{quizId}:word-0"],
            });
            Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
            var library = await LibraryAsync(query);
            Assert.Equal(quizId, library.SelectedQuizId);
            Assert.Equal(change == "Add", Assert.Single(library.Items).InAnki);
        }
    }

    [Fact]
    public async Task Adding_link_requires_antiforgery_and_reports_validation_as_problem_details()
    {
        var quizId = await SeedAsync();
        var response = await _client.PostAsJsonAsync("/api/web/anki/quizzes", new { quizId });
        await response.AssertProblemAsync(HttpStatusCode.BadRequest);
        await _client.SetWebAntiforgeryAsync();
        response = await _client.PostAsJsonAsync("/api/web/anki/quizzes", new { quizId, TimeZoneId = new string('x', 129) });
        var problem = await response.AssertProblemAsync(HttpStatusCode.BadRequest);
        Assert.True(problem.GetProperty("errors").TryGetProperty("TimeZoneId", out _));
        await using var scope = _factory.Services.CreateAsyncScope();
        Assert.Empty(await scope.ServiceProvider.GetRequiredService<GlosifyContext>().AnkiCards.ToListAsync());
    }

    [Fact]
    public async Task Items_persists_the_bound_changes()
    {
        var quizId = await SeedAsync();
        await _client.SetWebAntiforgeryAsync();
        var response = await _client.PutAsJsonAsync("/api/web/anki/items", new
        {
            TimeZoneId = "Europe/Stockholm", Add = new[] { $"words:{quizId}:word-0" },
        });
        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        await using var scope = _factory.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<GlosifyContext>();
        Assert.Equal(2, await db.AnkiCards.CountAsync(card => card.IsActive && card.Note.WordId == "word-0"));
        Assert.Equal("Europe/Stockholm", (await db.AnkiCollections.SingleAsync()).TimeZoneId);
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task Items_rejects_missing_antiforgery_and_oversized_batches(bool oversized)
    {
        var quizId = await SeedAsync();
        if (oversized) await _client.SetWebAntiforgeryAsync();
        var response = await _client.PutAsJsonAsync("/api/web/anki/items", new
        {
            TimeZoneId = "UTC", Add = Enumerable.Range(0, oversized ? 2001 : 1).Select(i => $"words:{quizId}:word-{i}"),
        });
        await response.AssertProblemAsync(HttpStatusCode.BadRequest);
        await using var scope = _factory.Services.CreateAsyncScope();
        Assert.Empty(await scope.ServiceProvider.GetRequiredService<GlosifyContext>().AnkiCards.ToListAsync());
    }

    [Fact]
    public async Task Library_tells_the_browser_the_server_change_limit()
    {
        await SeedAsync();
        Assert.Equal(AnkiCollectionService.MaximumMembershipChanges, (await LibraryAsync()).MaximumChanges);
    }

    [Theory]
    [InlineData(PracticeDirection.SourceToTarget)]
    [InlineData(PracticeDirection.TargetToSource)]
    public async Task Empty_direction_offers_a_switch_to_existing_cards(string selectedDirection)
    {
        var quizId = await SeedAsync();
        var otherDirection = selectedDirection == PracticeDirection.SourceToTarget
            ? PracticeDirection.TargetToSource : PracticeDirection.SourceToTarget;
        await using (var scope = _factory.Services.CreateAsyncScope())
        {
            var collections = scope.ServiceProvider.GetRequiredService<IAnkiCollectionService>();
            var collection = await collections.GetOrCreateAsync(UserId, "Polish", "UTC");
            await collections.SetPracticeDirectionAsync(collection.Id, selectedDirection, UserId);
            await collections.AddItemAsync(new(collection.Id, quizId, "words", "word-0",
                otherDirection == PracticeDirection.SourceToTarget, otherDirection == PracticeDirection.TargetToSource), UserId);
        }

        var library = await LibraryAsync();
        Assert.True(library.HasCards);
        Assert.True(Assert.Single(library.Items).InAnki);
        Assert.Equal(selectedDirection, library.Direction);
        Assert.Null((await StudyAsync()).State.Card);
        await _client.SetWebAntiforgeryAsync();
        var response = await _client.PutAsync($"/api/web/anki/direction?direction={otherDirection}", null);
        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        var switched = await StudyAsync();
        Assert.NotNull(switched.State.Card);
        Assert.Equal(otherDirection, switched.State.Direction);
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task Empty_collection_still_offers_settings(bool previouslyHadCards)
    {
        var quizId = await SeedAsync();
        if (previouslyHadCards)
        {
            await using var scope = _factory.Services.CreateAsyncScope();
            var collections = scope.ServiceProvider.GetRequiredService<IAnkiCollectionService>();
            var collection = await collections.GetOrCreateAsync(UserId, "Polish", "UTC");
            await collections.AddItemAsync(new(collection.Id, quizId, "words", "word-0", true, true), UserId);
            await collections.SetMembershipAsync(collection.Id, [], [new(quizId, "words", "word-0")], UserId);
        }

        var library = await LibraryAsync();
        Assert.False(library.HasCards);
        Assert.Equal(previouslyHadCards, library.CollectionId.HasValue);
        Assert.Single(library.Quizzes);
        Assert.False(Assert.Single(library.Items).InAnki);
    }

    [Fact]
    public async Task Picker_renders_every_item_without_pagination_and_preserves_selection()
    {
        var quizId = await SeedAsync();
        await using (var scope = _factory.Services.CreateAsyncScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<GlosifyContext>();
            for (var i = 1; i <= 105; i++)
                db.Words.Add(new Word { Id = $"paged-{i:D3}", QuizId = quizId, Lemma = $"target-{i:D3}", Translation = $"source-{i:D3}", CreatedAt = DateTimeOffset.UtcNow });
            await db.SaveChangesAsync();
        }
        var first = await LibraryAsync();
        Assert.Equal(106, first.Items.Count);
        Assert.All(first.Items, item => Assert.False(item.InAnki));
        Assert.Equal("paged-105", first.Items.Last().ItemId);
        await _client.SetWebAntiforgeryAsync();
        var key = $"words:{quizId}:paged-105";
        for (int i = 0; i < 2; i++)
        {
            var saved = await _client.PutAsJsonAsync("/api/web/anki/items", new { TimeZoneId = "UTC", Add = new[] { key } });
            Assert.Equal(HttpStatusCode.NoContent, saved.StatusCode);
            var searched = await LibraryAsync($"?quizId={quizId}&search=target-105");
            Assert.Equal(quizId, searched.SelectedQuizId);
            Assert.Equal("paged-105", Assert.Single(searched.Items).ItemId);
            Assert.True(searched.Items.Single().InAnki);
        }
    }

    [Fact]
    public async Task Choosing_a_quiz_previews_its_unticked_items_before_existing_anki_items()
    {
        var originalQuizId = await SeedAsync();
        var selectedQuizId = Guid.NewGuid();
        await using (var scope = _factory.Services.CreateAsyncScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<GlosifyContext>();
            db.AddRange(new Quiz { Id = selectedQuizId, UserId = UserId, Name = "Selected",
                SourceLanguage = "English", TargetLanguage = "Polish", Language = "Polish" },
                new Word { Id = "selected-word", QuizId = selectedQuizId, Lemma = "kot", Translation = "cat" });
            await db.SaveChangesAsync();
            await scope.ServiceProvider.GetRequiredService<IAnkiCollectionService>()
                .AddItemForLanguageAsync("Polish", "UTC", new(originalQuizId, "words", "word-0"), UserId);
        }
        var library = await LibraryAsync($"?quizId={selectedQuizId}");
        Assert.Equal(2, library.Items.Count);
        Assert.Equal("selected-word", library.Items[0].ItemId);
        Assert.False(library.Items[0].InAnki);
        Assert.Equal("word-0", library.Items[1].ItemId);
        Assert.True(library.Items[1].InAnki);
        Assert.Equal(selectedQuizId, library.SelectedQuizId);
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task Adding_a_word_to_a_full_linked_collection_returns_actionable_validation(bool api)
    {
        var quizId = await SeedAsync();
        await _client.SetWebAntiforgeryAsync();
        await FillCollectionAsync(quizId);
        var response = await _client.PostAsJsonAsync(api ? $"/api/quizzes/{quizId}/words" : "/api/web/quizzes/words",
            new { quizId, Word = "overflow", Translation = "overflow meaning" });
        await AssertCapacityAsync(response);
    }

    private static async Task AssertCapacityAsync(HttpResponseMessage response)
    {
        var problem = await response.AssertProblemAsync(HttpStatusCode.BadRequest);
        Assert.Equal("validation_failed", problem.GetProperty("code").GetString());
        var detail = problem.GetProperty("detail").GetString();
        Assert.Contains("10,000", detail);
        Assert.Contains("Remove some cards", detail);
        Assert.Equal(detail, problem.GetProperty("error").GetString());
    }

    [Fact]
    public async Task Add_to_anki_capacity_failure_returns_actionable_validation_without_saving()
    {
        var quizId = await SeedAsync();
        await FillCollectionAsync(quizId);
        var unlinkedQuizId = Guid.NewGuid();
        await using (var scope = _factory.Services.CreateAsyncScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<GlosifyContext>();
            db.AddRange(new Quiz { Id = unlinkedQuizId, UserId = UserId, Name = "Unlinked quiz",
                SourceLanguage = "English", TargetLanguage = "Polish", Language = "Polish" },
                new Word { Id = "overflow", QuizId = unlinkedQuizId, Lemma = "overflow", Translation = "additional" });
            await db.SaveChangesAsync();
        }
        await _client.SetWebAntiforgeryAsync();
        var response = await _client.PostAsJsonAsync("/api/web/anki/items",
            new { QuizId = unlinkedQuizId, ItemType = "words", ItemId = "overflow" });
        await AssertCapacityAsync(response);
        await using var verification = _factory.Services.CreateAsyncScope();
        var stored = verification.ServiceProvider.GetRequiredService<GlosifyContext>();
        Assert.Equal(10000, await stored.AnkiCards.CountAsync(card => card.IsActive));
        Assert.False(await stored.AnkiCards.AnyAsync(card => card.Note.WordId == "overflow"));
    }

    private async Task FillCollectionAsync(Guid quizId)
    {
        await using (var scope = _factory.Services.CreateAsyncScope())
        {
            // Seed the large fixture directly; the HTTP request below uses the normal
            // accounting-enabled services. Accounting itself has separate coverage.
            await using var db = new GlosifyContext(scope.ServiceProvider.GetRequiredService<DbContextOptions<GlosifyContext>>());
            // Spread the cards across quizzes to stay below the independent 1,000-item quiz limit.
            var otherQuizzes = Enumerable.Range(0, 5).Select(i => new Quiz
            {
                Id = Guid.NewGuid(), UserId = UserId, Name = $"Capacity {i}", SourceLanguage = "English",
                TargetLanguage = "Polish", Language = "Polish",
            }).ToArray();
            db.Quizzes.AddRange(otherQuizzes);
            db.Words.AddRange(Enumerable.Range(1, 4999).Select(i => new Word
            {
                Id = $"capacity-{i}", QuizId = otherQuizzes[(i - 1) / 1000].Id,
                Lemma = $"target {i}", Translation = $"meaning {i}",
            }));
            await db.SaveChangesAsync();
            var collections = new AnkiCollectionService(db, TimeProvider.System);
            var collection = await collections.GetOrCreateAsync(UserId, "Polish", "UTC");
            db.AnkiQuizLinks.AddRange(otherQuizzes.Select(quiz => quiz.Id).Append(quizId).Select(id => new AnkiQuizLink
            {
                AnkiCollectionId = collection.Id, QuizId = id, WordsSourceToTarget = true, WordsTargetToSource = true,
            }));
            await db.SaveChangesAsync();
            await collections.SyncCollectionAsync(collection.Id);
            Assert.Equal(10000, await db.AnkiCards.CountAsync(card => card.IsActive));
        }
    }

    private async Task<Guid> SeedAsync()
    {
        await using var scope = _factory.Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<GlosifyContext>();
        db.Add(new ResourceAccountingState { Id = 1, Ready = true });
        await db.SaveChangesAsync();
        db.Users.Add(new ApplicationUser { Id = UserId, UserName = "anki@example.test" });
        var quizId = Guid.NewGuid();
        db.Quizzes.Add(new Quiz
        {
            Id = quizId, UserId = UserId, Name = "Basics", SourceLanguage = "English",
            TargetLanguage = "Polish", Language = "Polish",
        });
        db.Words.Add(new Word { Id = "word-0", QuizId = quizId, Lemma = "dom", Translation = "house" });
        await db.SaveChangesAsync();
        return quizId;
    }

    [Fact]
    public async Task Typing_requires_an_explicit_index_even_for_the_first_prompt()
    {
        var quizId = await SeedAsync();
        await _client.SetWebAntiforgeryAsync();
        using var start = await _client.PostAsJsonAsync("/api/web/practice/typing", new PracticeStart(quizId));
        start.EnsureSuccessStatusCode();
        var step = Assert.IsType<PracticeStep>(await start.Content.ReadFromJsonAsync<PracticeStep>());
        Assert.Equal(0, step.Index);

        const string url = "/api/web/practice/typing/answer";
        using var missing = await _client.PostAsJsonAsync(url, new { step.SessionId, UserAnswer = "dom" });
        await missing.AssertProblemAsync(HttpStatusCode.BadRequest);

        using var valid = await _client.PostAsJsonAsync(url, new TypingSubmission(step.SessionId, 0, "dom"));
        valid.EnsureSuccessStatusCode();
        var result = Assert.IsType<TypingFeedback>(await valid.Content.ReadFromJsonAsync<TypingFeedback>());
        Assert.True(result.IsCorrect);
        Assert.Equal(1, result.Step.Index);
    }

    [Theory]
    [InlineData(true, PracticeDirection.SourceToTarget)]
    [InlineData(true, PracticeDirection.TargetToSource)]
    [InlineData(false, PracticeDirection.SourceToTarget)]
    [InlineData(false, PracticeDirection.TargetToSource)]
    public async Task Study_cards_keep_their_language_and_only_return_the_answer_after_reveal(bool anki, string direction)
    {
        var quizId = await SeedAsync();
        if (anki)
        {
            await using var scope = _factory.Services.CreateAsyncScope();
            var collections = scope.ServiceProvider.GetRequiredService<IAnkiCollectionService>();
            var collection = await collections.GetOrCreateAsync(UserId, "Polish", "UTC");
            await collections.AddItemAsync(new(collection.Id, quizId, "words", "word-0", true, true), UserId);
            await collections.SetPracticeDirectionAsync(collection.Id, direction, UserId);
        }
        var target = direction == PracticeDirection.TargetToSource;
        if (anki)
        {
            var initial = await StudyAsync();
            Assert.False(initial.AnswerRevealed);
            var hidden = Assert.IsType<AnkiStudyCard>(initial.State.Card);
            Assert.Empty(hidden.Answer);
            Assert.Empty(hidden.Intervals);
            Assert.Equal(target ? "dom" : "house", hidden.Prompt);
            Assert.Equal(target ? "Polish" : "English", hidden.PromptLanguage);
            var revealed = await StudyAsync($"?cardId={hidden.CardId}");
            Assert.True(revealed.AnswerRevealed);
            var shown = Assert.IsType<AnkiStudyCard>(revealed.State.Card);
            Assert.Equal(target ? "house" : "dom", shown.Answer);
            Assert.Equal(target ? "English" : "Polish", shown.AnswerLanguage);
            Assert.Equal(new[] { "again", "easy", "good", "hard" }, shown.Intervals.Keys.Order());
            Assert.NotEqual(Guid.Empty, revealed.ClientToken);
            return;
        }
        var card = await RevealFlashcardAsync(quizId, direction);
        Assert.Equal(target ? "dom" : "house", card.Prompt);
        Assert.Equal(target ? "house" : "dom", card.Answer);
        Assert.Equal(target ? "Polish" : "English", card.PromptLanguage);
        Assert.Equal(target ? "English" : "Polish", card.AnswerLanguage);
    }

    private async Task<PracticeStep> RevealFlashcardAsync(Guid quizId, string direction)
    {
        await _client.SetWebAntiforgeryAsync();
        var response = await _client.PostAsJsonAsync("/api/web/practice/flashcards", new PracticeStart(quizId, Direction: direction));
        response.EnsureSuccessStatusCode();
        var step = Assert.IsType<PracticeStep>(await response.Content.ReadFromJsonAsync<PracticeStep>());
        Assert.Null(step.Answer);
        var reveal = await _client.PostAsync($"/api/web/practice/flashcards/{step.SessionId}/0/reveal", null);
        reveal.EnsureSuccessStatusCode();
        var shown = Assert.IsType<PracticeStep>(await reveal.Content.ReadFromJsonAsync<PracticeStep>());
        Assert.Equal(step.Prompt, shown.Prompt);
        Assert.Equal(step.PromptLanguage, shown.PromptLanguage);
        Assert.Equal(step.AnswerLanguage, shown.AnswerLanguage);
        return shown;
    }

    [Fact]
    public async Task Freestyle_flashcards_have_no_pronunciation_after_reveal()
    {
        var quizId = await SeedAsync();
        await using (var scope = _factory.Services.CreateAsyncScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<GlosifyContext>();
            var quiz = await db.Quizzes.SingleAsync();
            quiz.TargetLanguage = "Freestyle";
            quiz.SourceLanguage = "Freestyle";
            quiz.Language = "Freestyle";
            await db.SaveChangesAsync();
        }
        ((FixedLanguageContext)_factory.Services.GetRequiredService<ILanguageContext>()).CurrentLanguage = "Freestyle";
        var card = await RevealFlashcardAsync(quizId, PracticeDirection.SourceToTarget);
        Assert.Equal("Freestyle", card.PromptLanguage);
        Assert.Equal("Freestyle", card.AnswerLanguage);
    }

    public void Dispose()
    {
        _client.Dispose();
        _factory.Dispose();
    }

    // Capture after the real authorization, antiforgery and model-binding pipeline.
    // Bulk persistence is covered by service tests; these cases target HTTP limits.
    private sealed class ItemsFormCapture : IActionFilter
    {
        public bool CaptureOnly { get; set; }
        public SaveAnkiItemsForm? Form { get; private set; }
        public bool ModelStateValid { get; private set; }

        public void OnActionExecuting(ActionExecutingContext context)
        {
            if (!CaptureOnly || context.Controller is not AnkiController
                || context.ActionDescriptor.RouteValues["action"] != nameof(AnkiController.Items)) return;
            Form = (SaveAnkiItemsForm)context.ActionArguments["form"]!;
            ModelStateValid = context.ModelState.IsValid;
            context.Result = new NoContentResult();
        }

        public void OnActionExecuted(ActionExecutedContext context) { }
    }

    private sealed class FixedLanguageContext : ILanguageContext
    {
        public string CurrentLanguage { get; set; } = "Polish";
        public IReadOnlyList<string> SupportedLanguages => ["Polish"];
        public bool TrySetLanguage(string language) => false;
        public void Clear() { }
    }

    private sealed class AuthenticatedPolicyEvaluator : IPolicyEvaluator
    {
        public Task<AuthenticateResult> AuthenticateAsync(AuthorizationPolicy policy, HttpContext context)
        {
            context.User = new ClaimsPrincipal(new ClaimsIdentity([new Claim(ClaimTypes.NameIdentifier, UserId)], "test"));
            return Task.FromResult(AuthenticateResult.Success(new AuthenticationTicket(context.User, "test")));
        }

        public Task<PolicyAuthorizationResult> AuthorizeAsync(AuthorizationPolicy policy,
            AuthenticateResult authenticationResult, HttpContext context, object? resource) =>
            Task.FromResult(PolicyAuthorizationResult.Success());
    }
}
