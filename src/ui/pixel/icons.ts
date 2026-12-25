// 12×12 icons, one letter per colour.
import { PixelCanvas, type Picture } from './canvas.ts';

export const PALETTE: Record<string, string> = {
  k: '#26343b', w: '#fdfbf2', g: '#3f8f68', G: '#2a6249', b: '#3d78b8', B: '#27507f', r: '#cf4b42', y: '#f0be4a',
  o: '#df8a3c', n: '#8a5a3c', N: '#5f3c2a', s: '#f0c39d', p: '#a779c4', l: '#a9d4e8', e: '#aeb9b8', E: '#6f7e80',
};

export const ICONS: Record<string, string[]> = {
  judge: ['kkkkkkkkkkkk', 'kGGGGGGGGGGk', 'kGwGGGGGGGGk', 'kGGwGGGGGGGk', 'kGwGGwwwGGGk', 'kGGGGGGGGGGk', 'kGyyyyGGGGGk', 'kGGGGGGGGGGk', 'kkkkkkkkkkkk', '....kEEk....', '...kEEEEk...', '..kkkkkkkk..'],
  book: ['............', '.kkkkk.kkkkk', 'kwwwwwkwwwwk', 'kwEEEwkwEEwk', 'kwwwwwkwwwwk', 'kwEEEwkwEEwk', 'kwwwwwkwwwwk', 'kwEEwwkwEEwk', 'kwwwwwkwwwwk', 'kbbbbbkbbbbk', '.kkkkkkkkkkk', '............'],
  virtual: ['............', '.........kkk', '.........kbk', '.........kbk', '.....kkk.kbk', '.....kyk.kbk', '.....kyk.kbk', '.kkk.kyk.kbk', '.krk.kyk.kbk', '.krk.kyk.kbk', 'kkkkkkkkkkkk', '............'],
  upsolve: ['.kkkkkkkk...', '.kwwwwwwk...', '.kwrwrwwk...', '.kwwrwwwk...', '.kwrwrwwkkk.', '.kwwwwwkyyk.', '.kwwwwkyyk..', '.kwwwkyyk...', '.kwwkyyk....', '.kwwkkkk....', '.kwwwwwwk...', '.kkkkkkkk...'],
  stresstest: ['............', '...kk..kk...', '....kkkk....', '.k.krrrrk.k.', '..krrkkrrk..', '..krrkkrrk..', 'kkkrrkkrrkkk', '..krrkkrrk..', '.kkrrkkrrkk.', '.k.krrrrk.k.', '....kkkk....', '............'],
  project: ['....kkkk....', '.....kk.....', '....klwk....', '....klwk....', '....klwk....', '...klllwk...', '..kggggggk..', '..kgwggggk..', '.kggggwgggk.', '.kggggggggk.', '..kkkkkkkk..', '............'],
  club: ['............', '..kkk..kkk..', '.kkkkkkkkkk.', '.kssskkssskk', '.kssskkssskk', '..kkk..kkk..', '.kgggkkbbbk.', 'kggggkkbbbbk', 'kggggkkbbbbk', 'kggggkkbbbbk', 'kkkkkkkkkkkk', '............'],
  training: ['............', '.....kk.....', '...kkGGkk...', '.kkGGGGGGkk.', 'kGGGGGGGGGGk', '.kkGGGGGGkk.', '...kkGGkkyk.', '..kGkkkkGyk.', '..kGGGGGGyk.', '...kGGGGkyk.', '....kkkk.k..', '............'],
  study: ['.........kk.', '........kook', '.......kyyok', '......kyyk..', '.....kyyk...', '....kyyk....', '...kyyk.....', '..kyyk......', '.kssk.......', '.kkk........', '.EEEEEEEEE..', '............'],
  cram: ['kkkkkkkkkkkk', 'kGGGGGGGGGGk', 'kGwwGGGwGGGk', 'kGGwGwwwwGGk', 'kGwwGGGwGGGk', 'kGGGGGGGGGGk', 'knnnnnnnnnnk', 'kkkkkkkkkkkk', '....kkkk....', '....kssk....', '...krrrrk...', '...kkkkkk...'],
  rest: ['............', '......kkkk..', '........k...', '..kkk..k....', '....k.kkkk..', '...k........', '..kkk.......', 'k...........', 'kwwkbbbbbbk.', 'kwwkbbbbbbbk', 'kkkkkkkkkkkk', 'k..........k'],
  games: ['............', '............', '..kkkkkkkk..', '.kppppppppk.', 'kppkpppprppk', 'kpkkkppyppbk', 'kppkppppgppk', 'kppppppppppk', 'kpppkkkkpppk', 'kppk....kppk', '.kk......kk.', '............'],
  sports: ['....kkkk....', '..kkookokk..', '.koookooook.', '.kookkkoook.', 'kookookoookk', 'kkkkkkkkkkkk', 'kookookoookk', 'koookkooookk', '.kookokkook.', '.koookookok.', '..kkokokkk..', '....kkkk....'],
  exam: ['.kkkkkkkkk..', '.kwwwwwwwk..', '.kwEEEEwrk..', '.kwwwwwrwk..', '.kwEEwrwwk..', '.kwrwrwwwk..', '.kwwrwwwwk..', '.kwwwwwwwk..', '.kwEEEEEwk..', '.kwwwwwwwk..', '.kkkkkkkkk..', '............'],
  contest: ['.kk.........', '.kNkkkkkk...', '.kNkwkwkkkk.', '.kNwkwkwkwk.', '.kNkwkwkwkk.', '.kNwkwkwkwk.', '.kNkkkwkwkk.', '.kNk..kkkkk.', '.kNk........', '.kNk........', '.kNk........', '.kkk........'],
  medal: ['.kkk....kkk.', '.krrk..kbbk.', '..krrkkbbk..', '...krrbbk...', '....kkkk....', '...kyyyyk...', '..kywyyyyk..', '..kyyyyyok..', '..kyyyyyok..', '..kyyyyook..', '...kyyook...', '....kkkk....'],
  flag: ['.kkkkkkkkkk.', '.kbbbbrrrrk.', '.kbwwbrrrrk.', '.kbwwbrrrrk.', '.kbbbbrrrrk.', '.krrrrrrrrk.', '.krrrrrrrrk.', '.kkkkkkkkkk.', '.kNk........', '.kNk........', '.kNk........', '.kkk........'],
  weather: ['............', '...kkkk.....', '..keeeekkk..', '.keeeeeeeek.', 'keeeeeeeeeek', 'keeeeeeeeeek', '.kkkkkkkkkk.', '..b..b..b...', '.b..b..b....', '....y...b...', '...yy..b....', '....y.......'],
  tea: ['.......kk...', '......kk....', '..kkkkkkkk..', '..kwwwwwwk..', '..knnnnnnk..', '..knnnnnnk..', '...knnnnk...', '...knnnnk...', '...kNnNnk...', '...knNnNk...', '....kkkk....', '............'],
  bulb: ['....kkkk....', '...kyyyyk...', '..kyywyyyk..', '..kywyyyyk..', '..kyyyyyyk..', '...kyyyyk...', '....kyyk....', '....kEEk....', '....kEEk....', '.....kk.....', '............', '............'],
  sad: ['............', '.kkk...kkk..', 'krrrk.krrrk.', 'krrrrkkrrrrk', 'krrrkrrrrrrk', '.krrrkrrrrk.', '..krkrrrrk..', '...krkrrk...', '....kkrk....', '.....kk.....', '............', '............'],
  chat: ['............', '.kkkkkkkkkk.', 'kwwwwwwwwwwk', 'kwEEEEEEwwwk', 'kwwwwwwwwwwk', 'kwEEEEwwwwwk', 'kwwwwwwwwwwk', '.kkkwwkkkkk.', '...kwk......', '...kk.......', '............', '............'],
  envelope: ['..kkkkkkkk..', '..krrrrrrk..', '..krryyrrk..', '..krykkyrk..', '..krryyrrk..', '..krrrrrrk..', '..krryyrrk..', '..krryyrrk..', '..krryyrrk..', '..krrrrrrk..', '..kkkkkkkk..', '............'],
  calendar: ['..k......k..', 'kkkkkkkkkkkk', 'krrrrrrrrrrk', 'kkkkkkkkkkkk', 'kwwwwwwwwwwk', 'kwEwEwEwEwwk', 'kwwwwwwwwwwk', 'kwEwrwEwEwwk', 'kwwwwwwwwwwk', 'kwEwEwEwwwwk', 'kwwwwwwwwwwk', 'kkkkkkkkkkkk'],
  // held up to be read: the character sees the inside, we see the back
  book_back: ['............', '.wwwww.wwwww', 'kkkkkkkkkkkk', 'kbbbbkkbbbbk', 'kbyybkkbbbbk', 'kbyybkkbbbbk', 'kbbbbkkbbbbk', 'kbbbbkkbbbbk', 'kbbbbkkbbbbk', 'kBBBBkkBBBBk', 'kkkkkkkkkkkk', '............'],
  paper_back: ['............', '.kkkkkkkkkk.', '.kwwwwwwwwk.', '.kwwwwwwwwk.', '.kwweweewwk.', '.kwwwwwwwwk.', '.kwweeewwwk.', '.kwwwwwwwwk.', '.kwwwwwwwwk.', '.kwwwwwwwek.', '.kkkkkkkkkk.', '............'],
  cards_back: ['............', '....kkkk....', '.kkkkrrkkkk.', 'krrkrrrrkrrk', 'krwkrwwrkwrk', 'krrkrrrrkrrk', 'krwkrwwrkwrk', 'krrkrrrrkrrk', '.krkrwwrkrk.', '.krrkrrkrrk.', '..kkkkkkkk..', '............'],
  // starting backgrounds
  bg_early_coder: ['............', '............', 'kkkkkkkkkkkk', 'kwEwEwEwEwEk', 'kwwwwwwwwwwk', 'kEwEwEwEwEwk', 'kwwwwwwwwwwk', 'kwEggggggEwk', 'kwwwwwwwwwwk', 'kkkkkkkkkkkk', '............', '............'],
  bg_gifted_math: ['k...........', 'kk..........', 'kyk.........', 'kyyk........', 'kyyyk.......', 'kykyyk......', 'kykkyyk.....', 'kyk.kyyk....', 'kykkkkyyk...', 'kyyyyyyyyk..', 'kkkkkkkkkkk.', '............'],
  bg_ordinary: ['....kkkk....', '...kk..kk...', '..kkkkkkkk..', '.kbbbbbbbbk.', '.kbbbbbbbbk.', '.kBBByyBBBk.', 'kkbbbyybbbkk', 'kbkbbbbbbkbk', 'kbkBBBBBBkbk', 'kbkbbbbbbkbk', 'kkkbbbbbbkkk', '..kkkkkkkk..'],
  bg_cram_kid: ['............', '..kkkkkkkkk.', '.kwwwwwwwwk.', '.kkkkkkkkkk.', '.krrrrrrrkwk', '.kkkkkkkkkk.', 'kwwwwwwwwk..', 'kkkkkkkkkkk.', 'kwkyyyyyyyyk', '.kkkkkkkkkkk', 'kbbbbbbbbkwk', '.kkkkkkkkkkk'],
  bg_science_class: ['.kk......kk.', '..kwwwwwwk..', '..kwwwwEwk..', '..kwwwwwwk..', '..kwwwEEwk..', '..kggggggk..', '..kgggwggk..', '..kgggggwk..', '..kgwggggk..', '..kggggggk..', '..kkkkkkkk..', '............'],
};

/** Which icon goes with a message's `art` id (see say() in core/game/messages.js). */
const ART_ICON: Record<string, string> = {
  exam: 'exam', mock_exam_clash: 'exam', science_credit: 'exam', apcs: 'judge', gsat: 'exam', vim: 'judge', april_fools: 'judge',
  award: 'medal', qualify: 'contest', national_team: 'flag', cut: 'sad', comeback: 'bulb', burnout: 'rest', tired: 'rest',
  typhoon: 'weather', earthquake: 'weather', bubble_tea: 'tea', night_market: 'tea', epiphany: 'bulb', stresstest_epiphany: 'bulb',
  parents: 'chat', hacked: 'stresstest', senpai_notes: 'book', senpai_admission: 'chat', discord_night: 'chat', pc_broken: 'stresstest',
  training_invite: 'training', teacher_regional: 'chat', lunar_new_year: 'envelope', lounge: 'club', toi_final: 'exam',
  // From contestants' blogs (data/blogEvents.ts).
  codebook: 'book', brute_force_80: 'stresstest', nhspc_mock: 'contest', guesthouse_night: 'rest', fourth_again: 'sad',
  team_read_order: 'club', restroom_proof: 'bulb', apio_counts: 'contest', year_in_review: 'calendar',
  regional_tip: 'chat', regional_practice: 'club',
  leave: 'calendar', credit_failed: 'exam', make_up: 'exam',
};
export const artIcon = (art: string | undefined) => (art && ART_ICON[art]) || null;

const cache = new Map<string, Picture>();
/** The icon `id`, or null if there is none. */
export function iconPicture(id: string): Picture | null {
  if (!ICONS[id]) return null;
  if (!cache.has(id)) cache.set(id, new PixelCanvas(12, 12).grid(0, 0, ICONS[id], PALETTE).picture());
  return cache.get(id)!;
}
