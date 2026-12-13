using System.Security.Claims;
using Glosify.Controllers;
using Glosify.Contracts;
using Glosify.Infrastructure.Api;
using Glosify.Data;
using Glosify.Models;
using Glosify.Models.Entities;
using Glosify.Models.ViewModels;
using Glosify.Services.Anki;
using Glosify.Services.Language;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Time.Testing;
using Xunit;

namespace Glosify.Tests;

public sealed class AnkiControllerLanguageTests
{
    private const string UserId = "anki-controller-user";
    private static readonly DateTimeOffset Now = new(2026, 8, 17, 12, 0, 0, TimeSpan.Zero);

    [Theory]
    [InlineData("invalid")]
    [InlineData("")]
    public async Task Invalid_direction_returns_validation_feedback_without_changing_the_collection(string direction)
    {
        await using var context = CreateContext();
        await CreateCollectionService(context).GetOrCreateAsync(UserId, "Polish", "UTC");
        var original = (await context.AnkiCollections.SingleAsync()).DefaultDirection;
        var controller = CreateController(context, "Polish");
        var error = await Assert.ThrowsAsync<AnkiValidationException>(() => controller.Direction(direction, default));
        var response = ApiExceptionMapper.Map(error);
        Assert.Equal(400, response?.StatusCode);
        Assert.Equal(ApiErrorCodes.ValidationFailed, response?.Code);
        Assert.Contains("source-to-target", response?.Detail);
        Assert.Equal(original, (await context.AnkiCollections.SingleAsync()).DefaultDirection);
    }

    [Theory]
    [InlineData("invalid")]
    [InlineData(PracticeDirection.TargetToSource)]
    public async Task Direction_does_not_create_a_collection_before_the_first_add(string direction)
    {
        await using var context = CreateContext();
        var controller = CreateController(context, "Polish");

        await controller.Direction(direction, default);

        Assert.Empty(await context.AnkiCollections.ToListAsync());
    }

    [Fact]
    public async Task Direction_is_saved_on_the_current_language_collection()
    {
        await using var context = CreateContext();
        var collections = CreateCollectionService(context);
        var spanish = await collections.GetOrCreateAsync(UserId, "Spanish", "UTC");
        await collections.GetOrCreateAsync(UserId, "Polish", "UTC");
        var controller = CreateController(context, "Polish");

        await controller.Direction(PracticeDirection.TargetToSource, default);

        var polish = await context.AnkiCollections.SingleAsync(c => c.TargetLanguage == "Polish");
        Assert.Equal(PracticeDirection.TargetToSource, polish.DefaultDirection);
        Assert.Equal(PracticeDirection.SourceToTarget, (await context.AnkiCollections.SingleAsync(c => c.Id == spanish.Id)).DefaultDirection);
    }

    [Fact]
    public async Task Index_opens_the_current_language_collection_with_the_next_card()
    {
        await using var context = CreateContext();
        var (quiz, word) = await SeedQuizAsync(context, "Polish");
        var collections = CreateCollectionService(context);
        var polish = await collections.GetOrCreateAsync(UserId, "Polish", "UTC");
        await collections.GetOrCreateAsync(UserId, "Spanish", "UTC");
        Assert.True(await collections.AddItemAsync(new(polish.Id, quiz.Id, "words", word.Id, true, true), UserId));
        var controller = CreateController(context, "Polish");

        var result = await controller.Index(cancellationToken: CancellationToken.None);

        var model = Assert.IsType<AnkiLibrary>(result.Value);
        Assert.Equal(polish.Id, model.CollectionId);
        Assert.Equal("Polish", model.TargetLanguage);
        Assert.Equal(PracticeDirection.SourceToTarget, model.Direction);
        var review = Assert.IsType<Contracts.AnkiReview>((await controller.Study()).Value);
        var card = review.State.Card!;
        Assert.Empty(card.Answer);
        Assert.Empty(card.Intervals);
        var revealed = Assert.IsType<Contracts.AnkiReview>((await controller.Study(card.CardId)).Value);
        Assert.True(revealed.AnswerRevealed);
        Assert.Equal("dom", revealed.State.Card!.Answer);
        Assert.NotEmpty(revealed.State.Card.Intervals);
        Assert.Equal("house", card.Prompt);
        Assert.Equal("English", card.PromptLanguage);
        Assert.Equal(1, review.Statistics!.Counts.Total);
        Assert.False(review.AnswerRevealed);
    }

    [Fact]
    public async Task Index_without_a_collection_lists_quizzes_and_does_not_create_one()
    {
        await using var context = CreateContext();
        await SeedQuizAsync(context, "Polish");
        var controller = CreateController(context, "Polish");

        var result = await controller.Index(cancellationToken: CancellationToken.None);

        var model = Assert.IsType<AnkiLibrary>(result.Value);
        Assert.Null(model.CollectionId);
        Assert.False(model.HasCards);
        Assert.Single(model.Quizzes);
        Assert.IsType<NotFoundResult>((await controller.Study()).Result);
        Assert.Empty(await context.AnkiCollections.ToListAsync());
    }

    [Theory]
    [InlineData(false)]
    [InlineData(true)]
    public async Task AddQuiz_links_both_directions_and_optional_sentences(bool includeSentences)
    {
        await using var context = CreateContext();
        var (quiz, _) = await SeedQuizAsync(context, "Polish");
        var controller = CreateController(context, "Polish");

        var result = await controller.AddQuiz(new AddAnkiQuizForm { QuizId = quiz.Id, IncludeSentences = includeSentences, TimeZoneId = "Europe/Stockholm" }, default);

        Assert.IsType<NoContentResult>(result);
        var collection = await context.AnkiCollections.SingleAsync();
        Assert.Equal("Polish", collection.TargetLanguage);
        Assert.Equal("Europe/Stockholm", collection.TimeZoneId);
        var link = await context.AnkiQuizLinks.SingleAsync();
        Assert.True(link.WordsSourceToTarget && link.WordsTargetToSource);
        Assert.Equal(includeSentences, link.SentencesSourceToTarget);
        Assert.Equal(includeSentences, link.SentencesTargetToSource);
        var linked = Assert.Single((await controller.Index()).Value!.Quizzes);
        Assert.True(linked.Linked);
        Assert.Equal(includeSentences, linked.IncludeSentences);
    }

    [Fact]
    public async Task AddQuiz_rejects_a_quiz_from_another_app_language()
    {
        await using var context = CreateContext();
        var (spanishQuiz, _) = await SeedQuizAsync(context, "Spanish");
        var controller = CreateController(context, "Polish");

        var result = await controller.AddQuiz(new AddAnkiQuizForm { QuizId = spanishQuiz.Id }, default);

        Assert.IsType<NotFoundResult>(result);
        Assert.Empty(await context.AnkiQuizLinks.ToListAsync());
        Assert.Empty(await context.AnkiCollections.ToListAsync());
    }

    [Theory]
    [InlineData("quiz", false)]
    [InlineData("item", false)]
    [InlineData("items", false)]
    [InlineData("quiz", true)]
    [InlineData("item", true)]
    [InlineData("items", true)]
    public async Task Rejected_additions_do_not_create_collections_or_update_their_timezone(string action, bool existing)
    {
        await using var context = CreateContext();
        var (quiz, word) = await SeedQuizAsync(context, "Polish");
        if (existing)
            await CreateCollectionService(context).GetOrCreateAsync(UserId, "Polish", "UTC");
        var controller = CreateController(context, "Polish");
        const string zone = "Europe/Stockholm";

        switch (action)
        {
            case "quiz":
                Assert.IsType<NotFoundResult>(await controller.AddQuiz(
                    new AddAnkiQuizForm { QuizId = Guid.NewGuid(), TimeZoneId = zone }, default));
                break;
            case "item":
                Assert.IsType<NotFoundResult>(await controller.AddItem(new AddAnkiItemForm
                {
                    QuizId = quiz.Id, ItemType = "word", ItemId = "missing", TimeZoneId = zone,
                }, default));
                break;
            default:
                var error = await Assert.ThrowsAsync<AnkiValidationException>(() => controller.Items(new SaveAnkiItemsForm
                {
                    Add = [$"words:{quiz.Id}:{word.Id}", $"words:{quiz.Id}:missing"], TimeZoneId = zone,
                }, default));
                Assert.Equal(400, ApiExceptionMapper.Map(error)?.StatusCode);
                break;
        }

        var collections = await context.AnkiCollections.AsNoTracking().ToListAsync();
        if (existing) Assert.Equal("UTC", Assert.Single(collections).TimeZoneId);
        else Assert.Empty(collections);
        Assert.Empty(await context.AnkiNotes.ToListAsync());
        Assert.Empty(await context.AnkiQuizLinks.ToListAsync());
    }

    [Fact]
    public async Task Items_applies_posted_changes_and_rejects_malformed_keys()
    {
        await using var context = CreateContext();
        var (quiz, word) = await SeedQuizAsync(context, "Polish");
        var controller = CreateController(context, "Polish");

        Assert.IsType<BadRequestResult>(await controller.Items(new SaveAnkiItemsForm { Add = ["words:not-a-guid:x"] }, default));
        Assert.IsType<BadRequestResult>(await controller.Items(new SaveAnkiItemsForm { Add = [$"quizzes:{quiz.Id}:x"] }, default));
        Assert.Empty(await context.AnkiCollections.ToListAsync());

        var added = await controller.Items(new SaveAnkiItemsForm { Add = [$"words:{quiz.Id}:{word.Id}"] }, default);
        Assert.IsType<NoContentResult>(added);
        Assert.Equal(2, await context.AnkiCards.CountAsync(card => card.IsActive));

        var removed = await controller.Items(new SaveAnkiItemsForm { Remove = [$"words:{quiz.Id}:{word.Id}"] }, default);
        Assert.Equal(0, await context.AnkiCards.CountAsync(card => card.IsActive));
        Assert.IsType<NoContentResult>(removed);
    }

    [Fact]
    public async Task AddItem_from_the_quiz_page_adds_both_directions_without_a_redirect()
    {
        await using var context = CreateContext();
        var (quiz, word) = await SeedQuizAsync(context, "Polish");
        var controller = CreateController(context, "Polish");

        var result = await controller.AddItem(new AddAnkiItemForm { QuizId = quiz.Id, ItemType = "word", ItemId = word.Id }, default);

        Assert.IsType<NoContentResult>(result);
        Assert.Equal(2, await context.AnkiCards.CountAsync(card => card.IsActive));
    }

    [Fact]
    public async Task Rate_rejects_first_and_repeated_requests_without_a_client_token()
    {
        await using var context = CreateContext();
        var quiz = new Quiz
        {
            Id = Guid.NewGuid(),
            UserId = UserId,
            Name = "Basics",
            SourceLanguage = "English",
            TargetLanguage = "Polish",
            Language = "Polish",
            CreatedAt = Now,
        };
        var word = new Word
        {
            Id = $"word-{Guid.NewGuid():N}",
            QuizId = quiz.Id,
            Lemma = "dom",
            Translation = "house",
            CreatedAt = Now,
        };
        context.AddRange(quiz, word);
        await context.SaveChangesAsync();
        var collections = CreateCollectionService(context);
        var collection = await collections.GetOrCreateAsync(UserId, "Polish", "UTC");
        Assert.True(await collections.AddItemAsync(
            new(collection.Id, quiz.Id, "word", word.Id, true, false), UserId));
        var cardId = await context.AnkiCards.Select(card => card.Id).SingleAsync();

        var first = await CreateController(context, "Polish").Rate(new RateAnkiCardForm
        {
            CollectionId = collection.Id,
            CardId = cardId,
            Rating = AnkiRatings.Good,
            RowVersion = string.Empty,
        }, CancellationToken.None);
        var repeated = await CreateController(context, "Polish").Rate(new RateAnkiCardForm
        {
            CollectionId = collection.Id,
            CardId = cardId,
            Rating = AnkiRatings.Good,
            RowVersion = string.Empty,
        }, CancellationToken.None);

        Assert.IsType<BadRequestObjectResult>(first);
        Assert.IsType<BadRequestObjectResult>(repeated);
        Assert.Empty(await context.AnkiReviews.ToListAsync());
        Assert.Equal(0, (await context.AnkiCards.SingleAsync(card => card.Id == cardId)).ReviewCount);
    }

    [Fact]
    public async Task Rate_reports_an_invalid_rating_when_the_client_token_is_valid()
    {
        await using var context = CreateContext();
        var controller = CreateController(context, "Polish");
        controller.ModelState.AddModelError(
            nameof(RateAnkiCardForm.Rating),
            "Choose a supported rating.");

        var result = await controller.Rate(new RateAnkiCardForm
        {
            CollectionId = Guid.NewGuid(),
            CardId = Guid.NewGuid(),
            Rating = "invalid",
            ClientToken = Guid.NewGuid(),
        }, CancellationToken.None);

        var invalid = Assert.IsType<BadRequestObjectResult>(result);
        Assert.Contains("rating", Assert.IsType<string>(invalid.Value));
        Assert.Empty(await context.AnkiReviews.ToListAsync());
    }

    [Fact]
    public async Task Index_never_exposes_a_collection_id_for_another_language()
    {
        await using var context = CreateContext();
        var spanish = await CreateCollectionService(context).GetOrCreateAsync(UserId, "Spanish", "UTC");
        var library = (await CreateController(context, "Polish").Index()).Value!;
        Assert.Null(library.CollectionId);
        Assert.NotEqual(spanish.Id, library.CollectionId);
    }

    [Fact]
    public async Task Study_cannot_open_a_collection_from_another_app_language()
    {
        await using var context = CreateContext();
        await CreateCollectionService(context).GetOrCreateAsync(UserId, "Spanish", "UTC");
        var controller = CreateController(context, "Polish");

        var result = await controller.Study(cancellationToken: CancellationToken.None);

        Assert.IsType<NotFoundResult>(result.Result);
    }

    [Fact]
    public async Task Study_requires_an_existing_collection()
    {
        await using var context = CreateContext();
        var controller = CreateController(context, "Polish");

        var result = await controller.Study(Guid.NewGuid(), cancellationToken: CancellationToken.None);

        Assert.IsType<NotFoundResult>(result.Result);
    }

    [Fact]
    public async Task Rate_cannot_review_a_card_from_another_app_language()
    {
        await using var context = CreateContext();
        var (quiz, word) = await SeedQuizAsync(context, "Spanish");
        var collections = CreateCollectionService(context);
        var spanish = await collections.GetOrCreateAsync(UserId, "Spanish", "UTC");
        Assert.True(await collections.AddItemAsync(new(spanish.Id, quiz.Id, "words", word.Id, true, false), UserId));
        var cardId = await context.AnkiCards.Select(card => card.Id).SingleAsync();

        var result = await CreateController(context, "Polish").Rate(new RateAnkiCardForm
        {
            CollectionId = spanish.Id,
            CardId = cardId,
            Rating = AnkiRatings.Good,
            ClientToken = Guid.NewGuid(),
        }, CancellationToken.None);

        Assert.IsType<NotFoundResult>(result);
        Assert.Empty(await context.AnkiReviews.ToListAsync());
    }

    private static async Task<(Quiz Quiz, Word Word)> SeedQuizAsync(GlosifyContext context, string targetLanguage)
    {
        var quiz = new Quiz
        {
            Id = Guid.NewGuid(),
            UserId = UserId,
            Name = $"{targetLanguage} basics",
            SourceLanguage = "English",
            TargetLanguage = targetLanguage,
            Language = targetLanguage,
            CreatedAt = Now,
        };
        var word = new Word { Id = $"word-{Guid.NewGuid():N}", QuizId = quiz.Id, Lemma = "dom", Translation = "house", CreatedAt = Now };
        context.AddRange(quiz, word,
            new QuizSentence { Id = Guid.NewGuid(), QuizId = quiz.Id, Text = "To jest dom.", Translation = "This is a house.", CreatedAt = Now });
        await context.SaveChangesAsync();
        return (quiz, word);
    }

    private static AnkiController CreateController(GlosifyContext context, string language)
    {
        var collections = CreateCollectionService(context);
        var clock = new FakeTimeProvider(Now);
        var identity = new ClaimsIdentity([new Claim(ClaimTypes.NameIdentifier, UserId)], "Test");
        var httpContext = new DefaultHttpContext { User = new ClaimsPrincipal(identity) };
        return new AnkiController(
            collections,
            new AnkiStudyService(context, collections, new Fsrs6AnkiScheduler(), clock),
            new AnkiStatisticsService(context, clock),
            new FixedLanguageContext(language))
        {
            ControllerContext = new ControllerContext
            {
                HttpContext = httpContext,
            },
        };
    }

    private static AnkiCollectionService CreateCollectionService(GlosifyContext context) =>
        new(context, new FakeTimeProvider(Now));

    private static GlosifyContext CreateContext()
    {
        var options = new DbContextOptionsBuilder<GlosifyContext>()
            .UseInMemoryDatabase(Guid.NewGuid().ToString("N"))
            .Options;
        var context = new GlosifyContext(options);
        context.Users.Add(new ApplicationUser { Id = UserId, UserName = "anki-controller@example.test" });
        context.SaveChanges();
        return context;
    }

    private sealed class FixedLanguageContext(string currentLanguage) : ILanguageContext
    {
        public string? CurrentLanguage => currentLanguage;
        public IReadOnlyList<string> SupportedLanguages { get; } = ["English", "Polish", "Spanish", "Freestyle"];
        public bool TrySetLanguage(string language) => true;
        public void Clear() { }
    }
}
