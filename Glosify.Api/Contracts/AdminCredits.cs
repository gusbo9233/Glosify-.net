using System.ComponentModel.DataAnnotations;
using Glosify.Models.Entities;

namespace Glosify.Contracts;

public sealed record AiCreditUserRow(
    string UserId,
    string Email,
    int BalanceCredits,
    int ReservedCredits,
    int AvailableCredits,
    DateTimeOffset? TrialGrantedAt);

public sealed class AiCreditGrantInput
{
    [Required(ErrorMessage = "Choose a user first.")]
    [StringLength(450)]
    public string UserId { get; init; } = string.Empty;

    [Range(1, int.MaxValue, ErrorMessage = "Credits must be greater than zero.")]
    public int Credits { get; init; }

    [Required(ErrorMessage = "Add a note for the credit grant.")]
    [StringLength(512)]
    public string Note { get; init; } = string.Empty;
}

public sealed record AiCreditTransactionRow(
    string Kind,
    int CreditAmount,
    string? Feature,
    int? TotalTokens,
    string? Note,
    DateTimeOffset CreatedAt)
{
    public static AiCreditTransactionRow From(AiCreditTransaction transaction) => new(
        transaction.Kind,
        Glosify.Services.Ai.CreditAmounts.Display(transaction.CreditAmount),
        transaction.Feature,
        transaction.TotalTokens,
        transaction.Note,
        transaction.CreatedAt);
}
