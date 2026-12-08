// Senja Soccer — tuning constants: pitch, teams, speeds, stamina.
// One file, one job: every number the game balances on lives here.
export const VIEW = { w: 1280, h: 720 };

export const PITCH = { x: 96, y: 96, w: 1088, h: 528 };
export const GOAL = { mouth: 168, depth: 26 };

export const MATCH_SECONDS = 120; // real seconds that play out as 90 match minutes
export const BALL_R = 7;
export const PLAYER_R = 13;

export const TEAMS = {
  home: { key: 'home', name: 'SENJA FC', short: 'SEN', color: '#f5a623', dark: '#b97a08', text: '#241a00', attack: 1 },
  away: { key: 'away', name: 'FAJAR FC', short: 'FAJ', color: '#3a6fd8', dark: '#24478f', text: '#eaf1ff', attack: -1 },
};

export const GK_COLORS = { home: '#e8e13a', away: '#b06fd8' };

export const SPEEDS = {
  walk: 168,
  sprint: 248,
  ai: 162,
  gk: 210,
  ballFriction: 0.55, // ball speed retained per second
  ballMax: 920,
  pass: 520,
  shoot: 780,
  gkThrow: 430,
};

export const STAMINA = { max: 100, sprintDrain: 26, regen: 13, minFactor: 0.55 };

export const SHOOT_RANGE = 300; // px from goal centre where AI starts shooting
export const PASS_RANGE = 560; // max pass distance considered
