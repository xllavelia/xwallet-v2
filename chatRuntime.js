// Shared live chat state: lets the global notification listener know whether
// the user is currently inside a chat with the sender or muted that peer.
export const chatRuntime = {
  activePeerId: null,
  notificationsEnabled: true,
  mutedPeerIds: new Set(),
};
