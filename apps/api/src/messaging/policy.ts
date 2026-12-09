export function canAccessConversation(
  userId: string,
  participantAId: string,
  participantBId: string,
): boolean {
  return userId === participantAId || userId === participantBId;
}

export function canSendMessage(
  userId: string,
  participantAId: string,
  participantBId: string,
  conversationStatus: "OPEN" | "CLOSED",
): boolean {
  return (
    conversationStatus === "OPEN" &&
    canAccessConversation(userId, participantAId, participantBId)
  );
}
