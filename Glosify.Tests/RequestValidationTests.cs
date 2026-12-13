using System.ComponentModel.DataAnnotations;
using Xunit;

namespace Glosify.Tests;

public class RequestValidationTests
{
    [Fact]
    public void AddWordInput_RequiresWordAndTranslation()
    {
        var input = new AddWordInput { QuizId = Guid.NewGuid(), Word = "", Translation = "" };

        var errors = Validate(input).Select(r => r.MemberNames.FirstOrDefault()).ToArray();

        Assert.Contains(nameof(AddWordInput.Word), errors);
        Assert.Contains(nameof(AddWordInput.Translation), errors);
    }

    [Fact]
    public void AddWordInput_AcceptsValidPayload()
    {
        var input = new AddWordInput { QuizId = Guid.NewGuid(), Word = "casa", Translation = "house" };

        Assert.Empty(Validate(input));
    }

    [Fact]
    public void CreateQuizInput_RequiresAllNamedFields()
    {
        var input = new CreateQuizInput();

        var members = Validate(input).SelectMany(r => r.MemberNames).ToArray();

        Assert.Contains(nameof(CreateQuizInput.Name), members);
        Assert.Contains(nameof(CreateQuizInput.SourceLanguage), members);
        Assert.Contains(nameof(CreateQuizInput.TargetLanguage), members);
    }

    private static IReadOnlyList<ValidationResult> Validate(object instance)
    {
        var ctx = new ValidationContext(instance);
        var results = new List<ValidationResult>();
        Validator.TryValidateObject(instance, ctx, results, validateAllProperties: true);
        return results;
    }
}
