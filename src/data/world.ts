// The wastes around Crawler #279: a handful of sites and the people who hold
// them. Pure data, so the campaign layer can hand out jobs and standing without
// knowing anything about React.

export interface Site {
  id: string;
  name: string;
  blurb: string;
}

export interface WorldNpc {
  id: string;
  name: string;
  role: string;
  siteId: string;
  faction: string;
  blurb: string;
  /** Said while the crew is neither liked nor disliked. */
  greeting: string;
  /** Said once the crew has done right by them. */
  warm: string;
  /** Said once the crew has let them down. */
  cold: string;
}

export const SITES: Site[] = [
  {
    id: 'crawler',
    name: 'Crawler #279',
    blurb: 'Home ground: a rolling salvage town with one working crane and a bad boiler.',
  },
  {
    id: 'barrowtown',
    name: 'Barrowtown',
    blurb: 'A market built down into a dry reservoir. Water is money here and everyone counts.',
  },
  {
    id: 'salt-flats',
    name: 'Salt Flats Freight',
    blurb: 'A haulage yard on a cracked lakebed. If it needs moving, it goes through here.',
  },
  {
    id: 'rust-chapel',
    name: 'The Rust Chapel',
    blurb: 'A shrine of welded relics. The keepers remember every machine that ever saved a life.',
  },
  {
    id: 'dead-relay',
    name: 'The Dead Relay',
    blurb: 'A silent comms tower over a buried bunker. Somebody still answers the door.',
  },
  {
    id: 'evantis-yard',
    name: 'Evantis Reclamation Yard',
    blurb: 'A corporate depot with clean walls, armed clerks and a licence for everything.',
  },
];

export const WORLD_NPCS: WorldNpc[] = [
  {
    id: 'mae',
    name: 'Mother Mae',
    role: 'Kitchen keeper',
    siteId: 'barrowtown',
    faction: 'Barrowtown',
    blurb: 'Feeds half the town and knows the other half\u2019s debts.',
    greeting: 'Sit down. You look like a job that has not been paid for yet.',
    warm: 'Your plate is on the house. Do not tell the council.',
    cold: 'I still have bowls. I do not have work for you.',
  },
  {
    id: 'cricket',
    name: '\u2018Cricket\u2019 Voss',
    role: 'Parts trader',
    siteId: 'barrowtown',
    faction: 'Barrowtown',
    blurb: 'Trades in bolts, rumours and the occasional working reactor.',
    greeting: 'Buying or selling? Both is fine, one is faster.',
    warm: 'I put a good bearing aside for you. It fell off a truck. Politely.',
    cold: 'Price went up. For you it went up twice.',
  },
  {
    id: 'vick',
    name: 'Overseer Vick',
    role: 'Evantis clerk',
    siteId: 'evantis-yard',
    faction: 'Evantis',
    blurb: 'Signs the licences, files the losses, never leaves the yard.',
    greeting: 'State your chassis, your licence and your reason for existing here.',
    warm: 'Your paperwork is in order for once. I have noted it.',
    cold: 'Evantis does not deal with unlicensed scrap. Move along.',
  },
  {
    id: 'mirror',
    name: '\u2018Mirror\u2019 Adeyemi',
    role: 'Evantis surveyor',
    siteId: 'evantis-yard',
    faction: 'Evantis',
    blurb: 'Maps the ruins before anyone else is allowed to touch them.',
    greeting: 'Whatever you are about to do, I have already surveyed it and it is unsafe.',
    warm: 'I marked the good route for you. Take the third cut, not the second.',
    cold: 'You are standing on a survey line. Step off it.',
  },
  {
    id: 'hollis',
    name: 'Hollis Dane',
    role: 'Freight boss',
    siteId: 'salt-flats',
    faction: 'Salt Flats',
    blurb: 'Owns nine haulers and has lost eleven. The maths does not stop him.',
    greeting: 'Cargo needs moving. Guns usually help.',
    warm: 'You get first pick of the next haul. Do not make me regret it.',
    cold: 'I have drivers who come back. You are not on that list.',
  },
  {
    id: 'rill',
    name: 'Rill',
    role: 'Hauler pilot',
    siteId: 'salt-flats',
    faction: 'Salt Flats',
    blurb: 'Drives the water run and sings badly over an open channel.',
    greeting: 'If you are riding with me, keep the chatter off my frequency.',
    warm: 'I saved you the good seat. It still smells, but it is the good seat.',
    cold: 'Find another truck.',
  },
  {
    id: 'ash',
    name: 'Deacon Ash',
    role: 'Chapel keeper',
    siteId: 'rust-chapel',
    faction: 'Rust Chapel',
    blurb: 'Keeps a ledger of every machine that carried a person home.',
    greeting: 'The Chapel remembers. Tell me what you brought back.',
    warm: 'There is a place for your Mech on the wall now. It is earned.',
    cold: 'The wall has no room for you this week.',
  },
  {
    id: 'ness',
    name: 'Sister Ness',
    role: 'Relic reader',
    siteId: 'rust-chapel',
    faction: 'Rust Chapel',
    blurb: 'Reads pre-war plate off wrecks and will not sell what she finds.',
    greeting: 'Do not touch the blue casing. The rest is scrap, the blue casing is a name.',
    warm: 'I read a plate for you. It says the pilot came home. Good.',
    cold: 'Leave the relics. You have taken enough.',
  },
  {
    id: 'brass',
    name: 'Brass',
    role: 'Relay hermit',
    siteId: 'dead-relay',
    faction: 'Dead Relay',
    blurb: 'Sits in the tower and listens to a war that ended forty years ago.',
    greeting: 'You are transmitting on a dead band. Keep talking, I like the noise.',
    warm: 'The tower heard you coming and did not warn anyone. That is a favour.',
    cold: 'Band is closed. Static is friendlier.',
  },
  {
    id: 'tally',
    name: 'Tamsin \u2018Tally\u2019 Rook',
    role: 'Crawler quartermaster',
    siteId: 'crawler',
    faction: 'Crawler #279',
    blurb: 'Counts everything aboard, including the crew, twice.',
    greeting: 'Sign here. And here. The second one is the one that matters.',
    warm: 'I logged the extra scrap under your name. Do not ask how.',
    cold: 'Your account is short. Fix it before you take another crate out.',
  },
];

export const siteById = (id: string): Site | undefined => SITES.find((s) => s.id === id);

export const worldNpc = (id: string): WorldNpc | undefined => WORLD_NPCS.find((n) => n.id === id);

export const npcsAtSite = (siteId: string): WorldNpc[] => WORLD_NPCS.filter((n) => n.siteId === siteId);
