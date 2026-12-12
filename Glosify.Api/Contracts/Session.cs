using System.ComponentModel.DataAnnotations;
using Glosify.Models;
using Glosify.Services.Language;
using Glosify.Services.Speech;

namespace Glosify.Contracts;

public sealed record LanguageOption(string Code, string Name, string NativeName, string Locale, string Flag, string Region, bool IsLanguageLearning, string SpeechLocale, IReadOnlyList<string> Aliases)
{
    public static LanguageOption From(QuizLanguage language) => new(
        language.Code, language.Name, language.NativeName, language.Locale,
        language.IsLanguageLearning ? language.Flag : "", language.FlagRegion, language.IsLanguageLearning,
        VoiceMap.ResolveLocale(language.Code) ?? language.Locale,
        [language.TranslatorCode, language.ScribeCode, .. language.Aliases]);
}

public sealed record CultureOption(string Name, string NativeName, bool IsRightToLeft);
public sealed record PublicContact(string ControllerName, string ContactEmail, int TrialGrantCredits);
public sealed record BrowserSession(
    string? UserId, string? Email, bool IsAdmin, bool AvatarEnabled, bool PaymentsEnabled, bool GameEnabled,
    string Culture, LanguageOption? Language, HomeLanguageQuote? Quote,
    IReadOnlyList<CultureOption> Cultures, PublicContact Contact);

public sealed record LanguageSelection([param: Required, StringLength(64)] string Language);
public sealed record RequestToken(string Token);
public sealed record CreditBalance(int AvailableCredits);
