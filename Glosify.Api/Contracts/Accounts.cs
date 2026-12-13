using Glosify.Services.Ai;

namespace Glosify.Contracts;

public sealed record CreditPackage(string Key, string DisplayName, string DisplayPrice, int Credits);
public sealed record CreditCatalog(bool IsEnabled, IReadOnlyList<CreditPackage> Packages);
public sealed record CheckoutLink(string Url);
public sealed record PaymentConfirmation(bool IsPaid, bool WasFulfilled);
public sealed record CreditReport(
    IReadOnlyList<AiCreditUserRow> Users, AiCreditUserRow? SelectedUser,
    IReadOnlyList<AiCreditTransactionRow> RecentTransactions, EffectiveCreditPricingCatalog Pricing);
public sealed record GameEntry(DateTimeOffset StartedAt, string UserId, string SessionId, string Provider, string Model,
    string Endpoint, string ServiceTier, string Operation, string Outcome, long? InputTokens, long? CachedInputTokens,
    long? CacheWriteTokens, long? OutputTokens, decimal? AudioSeconds, long? Characters, string Measurement, decimal? EstimatedUsd);
public sealed record GameUsageReport(DateTimeOffset From, DateTimeOffset To, decimal EstimatedUsd, int Unpriced,
    int Pending, DateTimeOffset? Latest, int Sessions, decimal ActiveSeconds,
    IReadOnlyList<GameUsageBreakdown> Breakdown, IReadOnlyList<GameEntry> Entries);
public sealed record GameUsageBreakdown(string Provider, string Model, string Operation, int Calls, decimal EstimatedUsd, int Unpriced);
