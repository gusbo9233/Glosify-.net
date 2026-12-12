using Azure.Core;
using Glosify.Infrastructure.Concurrency;
using Glosify.Services;
using Glosify.Services.Ai;
using Glosify.Services.Ai.Assistant;
using Glosify.Services.Ai.Assistant.Runtime;
using Glosify.Services.Ai.Assistant.Tools;
using Glosify.Services.Ai.Generation;
using Glosify.Services.Anki;
using Glosify.Services.Auth;
using Glosify.Services.Books;
using Glosify.Services.Flashcards;
using Glosify.Services.Language;
using Glosify.Services.Legal;
using Glosify.Services.Payments;
using Glosify.Services.Quizzes;
using Glosify.Services.RealtimeTranslation;
using Glosify.Services.Speech;
using Glosify.Services.Storage;
using Glosify.Services.Typing;
using Glosify.Services.Translator;
using Glosify.Services.Words;
using Microsoft.Extensions.Http.Resilience;
using Microsoft.Extensions.Options;

namespace Glosify.Extensions;

public static class ApplicationServiceExtensions
{
    /// <summary>
    /// Options binding and the application service graph.
    /// </summary>
    public static IServiceCollection AddGlosifyServices(
        this IServiceCollection services,
        IConfiguration configuration,
        IWebHostEnvironment environment)
    {
        services.AddHttpContextAccessor();
        var legalOptions = services.AddOptions<LegalOptions>()
            .Bind(configuration.GetSection(LegalOptions.SectionName));
        if (!environment.IsDevelopment() && !environment.IsEnvironment("Testing"))
        {
            legalOptions
                .Validate(
                    options => !string.IsNullOrWhiteSpace(options.ControllerName),
                    "Legal:ControllerName is required outside development.")
                .Validate(
                    options => !string.IsNullOrWhiteSpace(options.ContactEmail)
                        && new System.ComponentModel.DataAnnotations.EmailAddressAttribute()
                            .IsValid(options.ContactEmail),
                    "Legal:ContactEmail must be a valid public email outside development.")
                .ValidateOnStart();
        }
        services.AddScoped<ILanguageContext, CookieLanguageContext>();
        services.AddScoped<IQuizLanguagePreferenceService, QuizLanguagePreferenceService>();

        services.AddOptions<GenerativeAiOptions>()
            .Bind(configuration.GetSection(GenerativeAiOptions.SectionName))
            .ValidateOnStart();
        services.Configure<GenerativeAiOptions>(options =>
        {
            // Always overwrite the bound property so GenerativeAi:ApiKey and old
            // provider settings can never become credential fallbacks.
            options.ApiKey = ResolveOpenAiApiKey(configuration);
        });
        services.AddSingleton<IValidateOptions<GenerativeAiOptions>, GenerativeAiOptionsValidator>();
        services.AddOptions<AiUsageOptions>()
            .Bind(configuration.GetSection("AiUsage"))
            .ValidateOnStart();
        services.AddSingleton<IValidateOptions<AiUsageOptions>, AiUsageOptionsValidator>();
        services.AddOptions<CreditPricingOptions>()
            .Bind(configuration.GetSection(CreditPricingOptions.SectionName))
            .ValidateOnStart();
        services.AddSingleton<IValidateOptions<CreditPricingOptions>, CreditPricingOptionsValidator>();
        services.AddSingleton<ICreditPricingResolver, CreditPricingResolver>();
        services.AddOptions<StripeOptions>()
            .Bind(configuration.GetSection(StripeOptions.SectionName))
            .ValidateOnStart();
        services.AddSingleton<IValidateOptions<StripeOptions>, StripeOptionsValidator>();
        services.AddOptions<ExtensionAuthOptions>()
            .Bind(configuration.GetSection(ExtensionAuthOptions.SectionName));
        services.AddOptions<DemoAccountOptions>()
            .Bind(configuration.GetSection(DemoAccountOptions.SectionName));
        services.AddScoped<DemoAccountSeeder>();
        services.AddOptions<RealtimeTranslationOptions>()
            .Bind(configuration.GetSection(RealtimeTranslationOptions.SectionName))
            .ValidateOnStart();
        services.AddSingleton<IValidateOptions<RealtimeTranslationOptions>, RealtimeTranslationOptionsValidator>();
        services.Configure<RealtimeTranslationOptions>(options =>
        {
            var elevenLabsApiKey = ResolveElevenLabsApiKey(configuration);
            if (!string.IsNullOrWhiteSpace(elevenLabsApiKey))
            {
                options.ElevenLabs.ApiKey = elevenLabsApiKey;
            }
        });
        // Register application services
        services.Configure<BlobStorageOptions>(configuration.GetSection("BlobStorage"));
        services.AddScoped<IQuizService, QuizService>();
        services.AddScoped<ICollectionService, CollectionService>();
        services.AddSingleton<IAnkiScheduler, Fsrs6AnkiScheduler>();
        services.AddScoped<IAnkiCollectionService, AnkiCollectionService>();
        services.AddScoped<Glosify.Services.Learning.ILearningInsightsService, Glosify.Services.Learning.LearningInsightsService>();
        services.AddScoped<IAnkiStudyService, AnkiStudyService>();
        services.AddScoped<IAnkiStatisticsService, AnkiStatisticsService>();
        services.AddScoped<IQuizJsonImportService, QuizJsonImportService>();
        services.AddScoped<IWordService, WordService>();
        services.AddSingleton<IQuizSessionRegistry, QuizSessionRegistry>();
        services.AddScoped<IFlashcardSessionService, FlashcardSessionService>();
        services.AddScoped<ITypingQuizService, TypingQuizService>();
        services.AddScoped<ITypingSessionService, TypingSessionService>();
        if ((environment.IsDevelopment() || environment.IsEnvironment("BrowserTesting"))
            && configuration.GetValue<bool>("BlobStorage:LocalFiles"))
        {
            services.AddSingleton<LocalBookDirectory>();
            services.AddScoped<IBookFileStorage, LocalBookFileStorage>();
        }
        else
        {
            services.AddScoped<IBookFileStorage, AzureBlobBookFileStorage>();
        }
        services.AddScoped<IPdfTextExtractionService, IsolatedPdfTextExtractionService>();
        services.AddScoped<IBookDocumentService, BookDocumentService>();
        services.AddSingleton<IBookPageTranslationCoordinator, BookPageTranslationCoordinator>();
        services.AddScoped<IBookPageTranslationService, BookPageTranslationService>();
        services.AddScoped<IQuizAttemptService, QuizAttemptService>();
        services.AddScoped<ITextTranslationService, TextTranslationService>();
        services.AddScoped<IAiCreditService, AiCreditService>();
        services.AddScoped<IStripePaymentService, StripePaymentService>();
        services.AddScoped<IPaidServiceGate, PaidServiceGate>();
        services.AddScoped<ITrialEligibilityService, TrialEligibilityService>();
        services.AddScoped<IExternalAccountUserStore, IdentityExternalAccountUserStore>();
        services.AddScoped<IExternalAccountService, ExternalAccountService>();
        services.AddSingleton<IExtensionAuthorizationCodeStore, ExtensionAuthorizationCodeStore>();
        services.AddSingleton<IMobileAuthorizationCodeStore, MobileAuthorizationCodeStore>();
        services.AddSingleton<IRealtimeTranslationRelayTokenStore, RealtimeTranslationRelayTokenStore>();
        services.AddSingleton<IKeyedAsyncLock, ReferenceCountedKeyedAsyncLock>();
        services.AddSingleton<AzureRealtimeSpeechTranscriber>();
        services.AddSingleton<IElevenLabsRealtimeWebSocketFactory, ElevenLabsRealtimeWebSocketFactory>();
        services.AddSingleton<ElevenLabsRealtimeSpeechTranscriber>();
        services.AddSingleton<IRealtimeSpeechTranscriber, RealtimeSpeechTranscriberRouter>();
        var translatorTimeout = TimeSpan.FromSeconds(Math.Clamp(
            configuration.GetValue<int?>(
                $"{RealtimeTranslationOptions.SectionName}:TranslatorTimeoutSeconds") ?? 5,
            1,
            30));
        services.AddHttpClient(AzureRealtimeTextTranslator.HttpClientName)
        .AddStandardResilienceHandler(options =>
        {
            // The standard handler owns timeouts and deliberately sets
            // HttpClient.Timeout to infinite.
            options.TotalRequestTimeout.Timeout = translatorTimeout;
            options.AttemptTimeout.Timeout = translatorTimeout;
            // Translation is billed per POST. Retrying an ambiguous failure can
            // submit and charge the same phrase more than once.
            options.Retry.DisableForUnsafeHttpMethods();
        });
        services.AddHttpClient(AzureTranslatorLanguageCatalog.HttpClientName, client =>
            client.BaseAddress = new Uri("https://api.cognitive.microsofttranslator.com/"))
        .AddStandardResilienceHandler(options =>
        {
            options.TotalRequestTimeout.Timeout = translatorTimeout;
            options.AttemptTimeout.Timeout = translatorTimeout;
        });
        var cloudflareTimeout = TimeSpan.FromSeconds(Math.Clamp(
            configuration.GetValue<int?>(
                $"{RealtimeTranslationOptions.SectionName}:Cloudflare:TimeoutSeconds") ?? 20,
            1,
            60));
        services.AddHttpClient(CloudflareSubtitleTranslator.HttpClientName)
        .AddStandardResilienceHandler(options =>
        {
            options.TotalRequestTimeout.Timeout = cloudflareTimeout;
            options.AttemptTimeout.Timeout = cloudflareTimeout;
            options.CircuitBreaker.SamplingDuration = cloudflareTimeout * 2;
            // Worker AI requests consume quota. Never resubmit an ambiguous POST.
            options.Retry.DisableForUnsafeHttpMethods();
        });
        services.AddSingleton<IRealtimeTranslationLanguageCatalog, AzureTranslatorLanguageCatalog>();
        services.AddSingleton<IRealtimeTextTranslator, AzureRealtimeTextTranslator>();
        services.AddSingleton<IEconomicalSubtitleTranslator, EconomicalSubtitleTranslator>();
        services.AddSingleton<ICloudflareSubtitleTranslator, CloudflareSubtitleTranslator>();
        services.AddSingleton<RealtimeTranslationRelayAuthorizationMonitor>();
        services.AddSingleton<IEnhancedTranslationRelay, OpenAiTranslationRelay>();
        services.AddSingleton<IScribeTranslationRelay, ScribeTranslationRelay>();
        services.AddSingleton<IRealtimeTranslationRelay, RealtimeTranslationRelayRouter>();
        services.AddScoped<IRealtimeTranslationService, RealtimeTranslationService>();
        services.AddScoped<IRealtimeTranslationTranscriptService, RealtimeTranslationTranscriptService>();
        services.AddScoped<IRealtimeTranslationCaptureService, RealtimeTranslationCaptureService>();
        services.AddHostedService<RealtimeTranslationCleanupService>();
        services.AddSingleton<IOpenAiResponsesTransport, OpenAiResponsesTransport>();
        services.AddScoped<OpenAiGenerativeAiClient>();
        services.AddScoped<IGenerativeAiClient>(services =>
            services.GetRequiredService<OpenAiGenerativeAiClient>());
        services.AddScoped<IQuizJsonImportRepairService, QuizJsonImportRepairService>();
        services.AddScoped<IImageTextExtractionService, LlmImageTextExtractionService>();
        services.AddOptions<AssistantRuntimeOptions>().Bind(configuration.GetSection("AssistantRuntime")).ValidateDataAnnotations().ValidateOnStart();
        services.AddOptions<JevOptions>().Bind(configuration.GetSection("Jev"))
            .Configure(o => o.ApiKey = configuration["TYPESAFE_API_KEY"] ?? o.ApiKey)
            .ValidateDataAnnotations().ValidateOnStart();
        services.AddSingleton<AssistantRunSignals>();
        services.AddScoped<AssistantRunStore>();
        services.AddScoped<AssistantRunContext>();
        services.AddScoped<AssistantConversation>();
        services.AddScoped<AssistantRunExecutor>();
        services.AddScoped<AssistantSyncAdapter>();
        services.AddSingleton<IAssistantRunWaiter, SignalRunWaiter>();
        services.AddScoped<AssistantUndoService>();
        services.AddScoped<IAssistantRunService, AssistantRunService>();
        services.AddScoped<AssistantEvaluationWorker>();
        services.AddHttpClient<IToolUseEvaluator, JevToolUseEvaluator>();
        services.AddHostedService<AssistantRunWorker>();
        services.AddAssistantTools();
        services.AddScoped<IChangeApplier, ChangeApplier>();
        services.AddScoped<AssistantContextResolver>();
        services.AddScoped<AssistantContextOptionsProvider>();
        services.AddScoped<AssistantMessagePresenter>();
        services.AddSingleton<AssistantIntentResolver>();
        services.AddScoped<AssistantTelemetryDeletionQueue>();
        services.AddScoped<AssistantThreadStore>();
        services.AddSingleton<AssistantAnalyticsBackgroundWriter>();
        services.AddSingleton<IAssistantAnalyticsBatchWriter>(services =>
            services.GetRequiredService<AssistantAnalyticsBackgroundWriter>());
        services.AddHostedService<AssistantAnalyticsBackgroundWriter>(services =>
            services.GetRequiredService<AssistantAnalyticsBackgroundWriter>());
        services.AddScoped<AssistantAnalyticsStore>();
        services.AddScoped<AssistantFeedbackService>();
        services.AddOptions<AssistantAnalyticsOptions>()
            .Bind(configuration.GetSection(AssistantAnalyticsOptions.SectionName))
            .ValidateOnStart();
        services.AddSingleton<IValidateOptions<AssistantAnalyticsOptions>, AssistantAnalyticsOptionsValidator>();
        services.AddHttpClient(
                AssistantTelemetryDeletionService.HttpClientName,
                client => client.BaseAddress = new Uri("https://management.azure.com"))
            .AddStandardResilienceHandler(options =>
            {
                options.Retry.DisableForUnsafeHttpMethods();
                options.TotalRequestTimeout.Timeout = TimeSpan.FromSeconds(30);
                options.AttemptTimeout.Timeout = TimeSpan.FromSeconds(10);
            });
        services.AddHostedService<AssistantTelemetryDeletionService>();
        services.AddScoped<AssistantChangeWorkflow>();
        services.AddScoped<IAssistantOrchestrator, AssistantOrchestrator>();

        services.AddOptions<SpeechOptions>()
            .Bind(configuration.GetSection(SpeechOptions.SectionName))
            .Configure(options => { if (string.IsNullOrWhiteSpace(options.ApiKey)) options.ApiKey = ResolveElevenLabsApiKey(configuration) ?? ""; })
            .Validate(options => options.TextSekPerMillionCharacters is > 0 and <= 1_000_000m
                && options.SekPerCredit is >= 0.000001m and <= 1_000_000m,
                "Speech character pricing and SEK per credit must be positive and bounded.")
            .Validate(options => options.MaxTextLength is > 0 and <= 200 && options.MemoryCacheBytes is > 0 and <= 67108864,
                "Speech segments must be at most 200 characters and the cache at most 64 MiB.")
            .Validate(options => !options.Enabled || (!string.IsNullOrWhiteSpace(options.ApiKey)
                && options.AllowedVoiceIds.Contains(options.DefaultVoiceId)), "Enabled speech requires an API key and an allowlisted default voice.")
            .Validate(options => !options.Enabled || configuration.GetSection("AiUsage:MonthlyBudget:Models")
                .Get<List<AiModelPriceOptions>>()?.Any(price => price.Deployment == ElevenLabsTextToSpeechService.Model
                    && price.TextSekPerMillionCharacters > 0) == true,
                "Enabled speech requires an explicit positive eleven_v3 TextSekPerMillionCharacters price.")
            .ValidateOnStart();
        services.AddSingleton<TokenCredential>(_ =>
            AzureCredentialFactory.Create(environment, configuration));
        services.AddSingleton<GlosifyBlobServiceClient>();
        // Synthesis POSTs must not be automatically retried after an ambiguous outcome.
        services.AddHttpClient(ElevenLabsTextToSpeechService.ClientName, client => client.Timeout = TimeSpan.FromSeconds(30))
            .ConfigurePrimaryHttpMessageHandler(() => new SocketsHttpHandler { AllowAutoRedirect = false });
        services.AddSingleton<SpeechAudioCache>();
        services.AddScoped<SpeechProviderBudget>();
        services.AddScoped<ISpeechProviderBudget>(provider => provider.GetRequiredService<SpeechProviderBudget>());
        services.AddScoped<ITextToSpeechService, ElevenLabsTextToSpeechService>();
        services.AddOptions<Glosify.Services.Avatar.AvatarOptions>()
            .Bind(configuration.GetSection("Avatar"))
            .Validate(o => o.SynthesisSekPerMillionCharacters is > 0 and <= 1_000_000m, "Avatar provider pricing must be positive and bounded.")
            .Validate(o => o.MaxPreparedRecognitions is >= 0 and <= 16, "Avatar prepared recognition limit must be between 0 and the 16-session capacity.")
            .ValidateOnStart();
        services.AddSingleton<Glosify.Services.Avatar.AvatarSessions>();
        services.AddScoped<Glosify.Services.Avatar.AvatarPricing>();
        services.AddHttpClient<Glosify.Services.Avatar.IAvatarVoices, Glosify.Services.Avatar.AvatarVoices>(client => client.Timeout = TimeSpan.FromSeconds(15));
        services.AddScoped<Glosify.Services.Avatar.AvatarBilling>();
        services.AddScoped<Glosify.Services.Avatar.AvatarUsageReports>();
        services.AddScoped<Glosify.Services.Avatar.IAvatarSpeech, Glosify.Services.Avatar.AvatarSpeech>();
        services.AddScoped<Glosify.Services.Avatar.AvatarConversation>();
        services.AddScoped<Glosify.Services.Avatar.AvatarTranscriptService>();
        services.AddScoped<Glosify.Services.Avatar.AvatarAssistantContext>();
        services.AddHostedService<Glosify.Services.Avatar.AvatarMaintenance>();
        services.AddSingleton(TimeProvider.System);

        return services;
    }

    internal static string? ResolveElevenLabsApiKey(IConfiguration configuration)
    {
        var canonical = configuration[$"{RealtimeTranslationOptions.SectionName}:ElevenLabs:ApiKey"];
        if (!string.IsNullOrWhiteSpace(canonical))
        {
            return canonical;
        }

        var legacy = configuration["Elevenlabs_key"];
        return !string.IsNullOrWhiteSpace(legacy)
            ? legacy
            : configuration["ELEVENLABS_API_KEY"];
    }

    internal static string ResolveOpenAiApiKey(IConfiguration configuration)
    {
        var apiKey = configuration["OPENAI_SECRET_KEY"];
        return string.IsNullOrWhiteSpace(apiKey)
            ? string.Empty
            : apiKey.Trim();
    }
}
