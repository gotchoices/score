/** Addresses within the app. They all follow the `#`. */
const strand = (id: string): string => `#/s/${encodeURIComponent(id)}`;
const feedback = (id: string, activityId: string): string => `${strand(id)}/feedback/${encodeURIComponent(activityId)}`;
const game = (id: string, activityId: string): string => `${strand(id)}/game/${encodeURIComponent(activityId)}`;

export const paths = {
  home: '#/', newStrand: '#/new', join: '#/join', settings: '#/settings', cadrons: '#/settings/cadrons',
  strand, invite: (id: string) => `${strand(id)}/invite`, members: (id: string) => `${strand(id)}/members`,
  newGame: (id: string) => `${strand(id)}/game/new`, game,
  editGame: (id: string, activityId: string) => `${game(id, activityId)}/edit`,
  players: (id: string, activityId: string) => `${game(id, activityId)}/players`,
  feedback,
  renameFeedback: (id: string, activityId: string) => `${feedback(id, activityId)}/edit`,
  newTopic: (id: string, activityId: string) => `${feedback(id, activityId)}/topic`,
  presentFeedback: (id: string, activityId: string) => `${feedback(id, activityId)}/present`,
  present: (id: string, activityId: string) => `${game(id, activityId)}/present`,
};
