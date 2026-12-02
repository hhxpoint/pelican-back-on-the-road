// The design is a 16:9 painted stage. All gameplay distances are in metres.
export const VW = 1280;
export const VH = 720;
export const PX_PER_M = 74;
export const HERO_X = 0.305;

export const CFG = {
  version: '1.0.0',
  saveKey: 'pelican-road.save.v1',
  physicsHz: 120,
  view: { behind: 18, ahead: 44, roadBottom: 720 },
  runner: {
    speed0: 7.4,
    speedMax: 14.8,
    speedTau: 1650,
    jumpV: 9.7,
    gravity: 26,
    flapV: 7.2,
    glideGravity: 5.2,
    glideFall: 3.2,
    glideMax: 2.35,
    tuckTime: 0.62,
    fastFall: 20,
    coyote: 0.1,
    jumpBuffer: 0.16,
    tuckBuffer: 0.16,
    width: 0.84,
    height: 2.3,
    tuckHeight: 1.16,
    crashTime: 1.02,
    invuln: 1.8,
    fallRescue: 0.85,
    maxHearts: 5,
    startHearts: 3,
  },
  score: {
    perMetre: 2,
    fish: 12,
    goldenFish: 90,
    feather: 45,
    rescue: 300,
    nearMiss: 18,
    milestone: 120,
    flowStart: 400,
  },
  flow: {
    fish: 2.2,
    golden: 18,
    near: 9,
    rescue: 28,
    perfect: 4,
    decay: 1.2,
    duration: 7.2,
    speed: 1.24,
    scoreMul: 2,
  },
  days: [
    { at: 0, name: '午后', en: 'AFTERNOON' },
    { at: 900, name: '金色时刻', en: 'GOLDEN HOUR' },
    { at: 1800, name: '日落', en: 'SUNSET' },
    { at: 2800, name: '蓝调', en: 'BLUE HOUR' },
    { at: 3800, name: '夜航', en: 'NIGHT PASSAGE' },
  ],
  milestones: [250, 500, 900, 1440, 2000, 2800, 3800, 5200, 7000],
  tutorials: [
    { at: 34, key: 'jump' },
    { at: 92, key: 'glide' },
    { at: 150, key: 'tuck' },
  ],
};

export const FONT_SERIF = '"Noto Serif SC","Songti SC","STSong","SimSun",Georgia,serif';
export const FONT_HAND = '"Kaiti SC","STKaiti","KaiTi",serif';
