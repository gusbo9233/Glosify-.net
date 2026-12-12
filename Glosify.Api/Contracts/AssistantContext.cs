namespace Glosify.Contracts;

public sealed record AssistantContextOptions(
    IReadOnlyList<AssistantQuizOption> Quizzes,
    IReadOnlyList<AssistantMaterialOption> Books,
    IReadOnlyList<AssistantMaterialOption> Transcripts);

public sealed record AssistantQuizOption(
    Guid Id,
    string Name,
    string SourceLanguage,
    string TargetLanguage);

public sealed record AssistantMaterialOption(Guid Id, string Title);
