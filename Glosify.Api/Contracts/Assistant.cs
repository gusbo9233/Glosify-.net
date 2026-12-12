using Glosify.Services.Ai.Assistant;
using Glosify.Services.Ai.Assistant.Runtime;

namespace Glosify.Contracts;

public sealed record AssistantChatList(IReadOnlyList<AssistantChatSummary> Chats);
public sealed record AssistantUndoResponse(int Undone, int Kept, AssistantRunView Run);
