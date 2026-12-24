// The journey: a chain of tasks that pulls the traveller across the whole vale.
export const QUESTS = [
  { title: 'The Lantern Road', text: 'Follow the road north to Willowmere Village', target: 'village', reward: 'Village welcome' },
  { title: 'Fallen Stars', text: 'Gather 5 star shards scattered over the vale', target: null, reward: 'Shard charm' },
  { title: 'A Horse of Your Own', text: 'Mount the horse by the Willowmere stable (E)', target: 'village', reward: 'Swift hooves' },
  { title: 'Three Beacons', text: 'Light the beacons at Windmill Hill, Frostpeak and Suncrest (F)', target: null, reward: 'Beacon keeper' },
  { title: 'The Last Light', text: 'Bring the dawn flame to Suncrest Lighthouse', target: 'lighthouse', reward: 'Dawn over the vale' },
];

export const state = {
  quest: 0, shards: 0, beaconsLit: 0, rode: false, finished: false,
  visited: new Set(), startedAt: 0, finishedAt: 0,
};

export function questProgress() {
  switch (state.quest) {
    case 1: return `${Math.min(state.shards, 5)} / 5 shards`;
    case 3: return `${state.beaconsLit} / 3 beacons lit`;
    default: return '';
  }
}
