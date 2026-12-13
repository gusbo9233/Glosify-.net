using Glosify.Contracts;

namespace Glosify.Services.Guest;

public sealed partial class GuestSamples
{
    public static readonly Guid SampleId = Guid.Parse("d528b31d-dfb9-4d51-90e9-18cb316575ea");
    private string OriginalTranslation => Language.IsLanguageLearning ? $"{_phrases[0]}! {_phrases[5]} {_phrases[6]}" : "Mercury is closest to the Sun. Jupiter is the largest planet.";
    private string TranslatedText => Language.IsLanguageLearning ? $"{Content[SourceCode][0]}! {Content[SourceCode][5]} {Content[SourceCode][6]}" : OriginalTranslation;
    private string[] TranscriptLines => Language.IsLanguageLearning
        ? [_phrases[3], _phrases[0], _phrases[5], _phrases[6], _phrases[1], _phrases[4]]
        : ["Which planet is closest to the Sun?", "Mercury.", "Which planet is the largest?", "Jupiter."];
    private string[] TranslatedLines => Language.IsLanguageLearning
        ? [Content[SourceCode][3], Content[SourceCode][0], Content[SourceCode][5], Content[SourceCode][6], Content[SourceCode][1], Content[SourceCode][4]]
        : TranscriptLines;
    private string ConversationTitle => Language.IsLanguageLearning ? $"A first conversation in {Language.Name}" : "Talking about planets";

    public StarterSample Sample() => new(SampleId, Title,
        Language.IsLanguageLearning ? $"{Language.Name} essentials" : Title,
        Language.Name, SourceLanguage, ContentCode, SourceCode, PdfUrl, Cards, ConversationTitle,
        TranscriptLines, TranslatedLines, OriginalTranslation, TranslatedText);
}
