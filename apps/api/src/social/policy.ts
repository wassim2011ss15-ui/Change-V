export function orderedUserPair(first: string, second: string): [string, string] {
  return first < second ? [first, second] : [second, first];
}

export function canSendFriendRequest(senderId: string, recipientId: string): boolean {
  return senderId !== recipientId;
}

export function canDecidePendingRequest(
  actorId: string,
  recipientId: string,
  status: string,
): boolean {
  return actorId === recipientId && status === "PENDING";
}

export function canSendPrivateProposal(
  senderId: string,
  recipientId: string,
  areFriends: boolean,
): boolean {
  return senderId !== recipientId && areFriends;
}
