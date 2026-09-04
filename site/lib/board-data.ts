export type BoardMember = {
  id: string;
  name: string;
  shortName: string;
  initials: string;
  bio: string;
  lens: string;
  image: string;
  source: string;
};

export const DEMO_QUESTION =
  'Should our B2B collaboration app eliminate its free tier and replace it with a 14-day trial?';

export const DEMO_CONTEXT =
  'We are an 18-person seed-stage company at $1.6M ARR. We have 6,000 free workspaces and 420 paying customers. Only 2.3% of free workspaces convert within 90 days, and free users generate 38% of support tickets. However, 34% of current paying customers first discovered us through a free workspace. We want faster growth and a simpler product, but we are worried about weakening word of mouth.';

export const BOARD_MEMBERS: BoardMember[] = [
  {
    id: 'daniel-ek',
    name: 'Daniel Ek',
    shortName: 'Daniel',
    initials: 'DE',
    bio: "Daniel Ek is the co-founder and CEO of Spotify who revolutionized the music industry by creating the world's largest audio streaming platform with over half a billion users and pioneering the freemium model that transformed how people consume music globally.",
    lens: 'Freemium, distribution, compounding',
    image: '/guests/daniel-ek.webp',
    source: 'https://www.davidsenra.com/episode/daniel-ek-spotify',
  },
  {
    id: 'david-heinemeier-hansson',
    name: 'David Heinemeier Hansson',
    shortName: 'DHH',
    initials: 'DHH',
    bio: 'David Heinemeier Hansson is the co-founder of 37signals, the company behind Basecamp, HEY, and ONCE.',
    lens: 'Focused products, pricing, independence',
    image: '/guests/david-heinemeier-hansson.webp',
    source: 'https://www.davidsenra.com/episode/david-heinemeier-hansson',
  },
  {
    id: 'lulu-cheng-meservey',
    name: 'Lulu Cheng Meservey',
    shortName: 'Lulu',
    initials: 'LCM',
    bio: 'Lulu Cheng Meservey is the founder of Rostra.',
    lens: 'Narrative, trust, communications',
    image: '/guests/lulu-cheng-meservey.webp',
    source: 'https://www.davidsenra.com/episode/lulu-cheng-meservey',
  },
  {
    id: 'sam-altman',
    name: 'Sam Altman',
    shortName: 'Sam',
    initials: 'SA',
    bio: 'Sam Altman is the co-founder and CEO of OpenAI.',
    lens: 'Company building, ambition, technology',
    image: '/guests/sam-altman.webp',
    source: 'https://www.davidsenra.com/episode/sam-altman',
  },
  {
    id: 'michael-ovitz',
    name: 'Michael Ovitz',
    shortName: 'Michael',
    initials: 'MO',
    bio: 'Michael Ovitz is an American talent agent and entrepreneur, best known for co-founding Creative Artists Agency (CAA).',
    lens: 'Talent, negotiation, institutions',
    image: '/guests/michael-ovitz.webp',
    source: 'https://www.davidsenra.com/episode/michael-ovitz-2',
  },
  {
    id: 'micky-malka',
    name: 'Micky Malka',
    shortName: 'Micky',
    initials: 'MM',
    bio: 'Micky Malka is the founder of Ribbit Capital.',
    lens: 'Fintech, networks, emerging markets',
    image: '/guests/micky-malka.webp',
    source: 'https://www.davidsenra.com/episode/micky-malka',
  },
  {
    id: 'jonathan-ross',
    name: 'Jonathan Ross',
    shortName: 'Jonathan',
    initials: 'JR',
    bio: "Jonathan Ross is the founder of Groq, creator of Google's TPU and Chief Software Architect at Nvidia.",
    lens: 'Infrastructure, latency, technical advantage',
    image: '/guests/jonathan-ross.webp',
    source: 'https://www.davidsenra.com/episode/jonathan-ross',
  },
  {
    id: 'scott-wu',
    name: 'Scott Wu',
    shortName: 'Scott',
    initials: 'SW',
    bio: 'Scott Wu is the co-founder and CEO of Cognition.',
    lens: 'AI products, engineering, velocity',
    image: '/guests/scott-wu.webp',
    source: 'https://www.davidsenra.com/episode/scott-wu',
  },
  {
    id: 'steve-stoute',
    name: 'Steve Stoute',
    shortName: 'Steve',
    initials: 'SS',
    bio: 'Steve Stoute is the founder and CEO of Translation and UnitedMasters.',
    lens: 'Culture, brand, distribution',
    image: '/guests/steve-stoute.webp',
    source: 'https://www.davidsenra.com/episode/steve-stoute',
  },
  {
    id: 'ed-catmull',
    name: 'Ed Catmull',
    shortName: 'Ed',
    initials: 'EC',
    bio: 'Ed Catmull is the co-founder of Pixar and former president of Disney Animation.',
    lens: 'Creative leadership, culture, candor',
    image: '/guests/ed-catmull.webp',
    source: 'https://www.davidsenra.com/episode/ed-catmull',
  },
  {
    id: 'rick-rubin',
    name: 'Rick Rubin',
    shortName: 'Rick',
    initials: 'RR',
    bio: 'Rick Rubin is an award-winning record producer and co-founder of Def Jam Recordings and American Recordings.',
    lens: 'Taste, simplification, creative process',
    image: '/guests/rick-rubin.webp',
    source: 'https://www.davidsenra.com/episode/rick-rubin',
  },
  {
    id: 'marc-andreessen',
    name: 'Marc Andreessen',
    shortName: 'Marc',
    initials: 'MA',
    bio: 'Marc Andreessen is the co-founder of a16z and Netscape.',
    lens: 'Markets, platforms, software strategy',
    image: '/guests/marc-andreessen.webp',
    source: 'https://www.davidsenra.com/episode/marc-andreessen',
  },
];

export const DEMO_BOARD_IDS = [
  'daniel-ek',
  'david-heinemeier-hansson',
  'lulu-cheng-meservey',
];

export function findMember(id: string) {
  return BOARD_MEMBERS.find((member) => member.id === id);
}
