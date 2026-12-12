using System.Net;
using System.Net.Http.Json;
using Glosify.Contracts;
using Glosify.Models;
using Xunit;

namespace Glosify.Tests;

public sealed class PracticeSettingsTests
{
    [Theory]
    [InlineData("typing", -1, 0, 100)]
    [InlineData("typing", 0, 0, 100)]
    [InlineData("typing", QuizSessionLimits.MaxItems + 1, 0, 100)]
    [InlineData("typing", 1, 51, 50)]
    [InlineData("flashcards", 1, 50, 50)]
    [InlineData("flashcards", 1, -1, 100)]
    [InlineData("flashcards", 1, 0, 101)]
    public async Task Rejects_invalid_settings_before_looking_up_the_quiz(string mode, int count, int start, int end)
    {
        using var app = new AvatarFixture();
        using var client = await app.Client("learner");
        await app.Antiforgery(client);
        using var response = await client.PostAsJsonAsync($"/api/web/practice/{mode}",
            new PracticeStart(Guid.NewGuid(), count, RangeStart: start, RangeEnd: end));
        await response.AssertProblemAsync(HttpStatusCode.BadRequest);
    }

    [Theory]
    [InlineData("typing", "unknown", "words")]
    [InlineData("flashcards", "source-to-target", "unknown")]
    [InlineData("flashcards", "sideways", "words")]
    [InlineData("typing", "target-to-source", "paragraphs")]
    [InlineData("flashcards", "", "words")]
    [InlineData("typing", "source-to-target", "")]
    public async Task Rejects_unsupported_directions_and_item_types(string mode, string direction, string type)
    {
        using var app = new AvatarFixture();
        using var client = await app.Client("learner");
        await app.Antiforgery(client);
        using var response = await client.PostAsJsonAsync($"/api/web/practice/{mode}",
            new PracticeStart(Guid.NewGuid(), Direction: direction, ItemType: type));
        await response.AssertProblemAsync(HttpStatusCode.BadRequest);
    }

    [Theory]
    [InlineData("typing", "target-to-source", "words")]
    [InlineData("typing", "source-to-target", "sentences")]
    [InlineData("flashcards", "source-to-target", "words")]
    [InlineData("flashcards", "target-to-source", "sentences")]
    public async Task Valid_practice_options_reach_the_owned_quiz_lookup(string mode, string direction, string type)
    {
        using var app = new AvatarFixture();
        using var client = await app.Client("learner");
        await app.Antiforgery(client);
        using var response = await client.PostAsJsonAsync($"/api/web/practice/{mode}",
            new PracticeStart(Guid.NewGuid(), Direction: direction, ItemType: type));
        await response.AssertProblemAsync(HttpStatusCode.NotFound);
    }
}
