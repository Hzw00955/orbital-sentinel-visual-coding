/* 星港守卫 · 轨道突围 — config.js：由 01_输入素材/data/stage_config.json 逐字节嵌入（sha256=5737100d7516462bcafb869f60713de45a96f5e1f847d618c30ed5cb4bc00f93）。请勿手改；改配置后运行 build 脚本。 */
(function (root) {
  'use strict';
  var SG = root.SG = root.SG || {};
  SG.CONFIG = {
  "meta": {
    "task": "10175",
    "scene": "太空射击",
    "type": "网页游戏",
    "difficulty": "专家",
    "game": "星港残响 · 轨道突围",
    "version": "2.0",
    "seed": 10175,
    "defaultSeed": 42
  },
  "canvas": {
    "w": 1280,
    "h": 720
  },
  "fps": 60,
  "difficulties": {
    "recruit": {
      "id": "recruit",
      "label": "新兵",
      "enemyHp": 0.8,
      "enemyBulletSpeed": 0.85,
      "scoreMult": 0.8
    },
    "standard": {
      "id": "standard",
      "label": "标准",
      "enemyHp": 1.0,
      "enemyBulletSpeed": 1.0,
      "scoreMult": 1.0
    },
    "veteran": {
      "id": "veteran",
      "label": "老兵",
      "enemyHp": 1.2,
      "enemyBulletSpeed": 1.1,
      "scoreMult": 1.5
    }
  },
  "player": {
    "lives": 3,
    "maxLives": 4,
    "speed": 430,
    "invulnFrames": 72,
    "dashCharges": 2,
    "dashFrames": 10,
    "dashInvulnFrames": 15,
    "dashSpeed": 920,
    "dashCooldownFrames": 120,
    "bombCharges": 1,
    "autoFire": false
  },
  "weapons": {
    "spread": {
      "name": "散射",
      "glyph": "散",
      "intervalFrames": [
        9,
        8,
        8
      ],
      "levels": [
        {
          "bullets": [
            {
              "ox": -8,
              "angle": -0.11
            },
            {
              "ox": 8,
              "angle": 0.11
            }
          ],
          "dmg": 1
        },
        {
          "bullets": [
            {
              "ox": -11,
              "angle": -0.17
            },
            {
              "ox": 0,
              "angle": 0
            },
            {
              "ox": 11,
              "angle": 0.17
            }
          ],
          "dmg": 1
        },
        {
          "bullets": [
            {
              "ox": -16,
              "angle": -0.3
            },
            {
              "ox": -8,
              "angle": -0.15
            },
            {
              "ox": 0,
              "angle": 0
            },
            {
              "ox": 8,
              "angle": 0.15
            },
            {
              "ox": 16,
              "angle": 0.3
            }
          ],
          "dmg": 1
        }
      ]
    },
    "homing": {
      "name": "追踪",
      "glyph": "追",
      "speed": 700,
      "turnRate": 0.075,
      "intervalFrames": [
        14,
        12,
        10
      ],
      "levels": [
        {
          "count": 1,
          "dmg": 2,
          "spread": 0
        },
        {
          "count": 2,
          "dmg": 2,
          "spread": 14
        },
        {
          "count": 2,
          "dmg": 3,
          "spread": 14
        }
      ]
    },
    "pierce": {
      "name": "穿透",
      "glyph": "穿",
      "speed": 1150,
      "intervalFrames": [
        16,
        15,
        14
      ],
      "levels": [
        {
          "count": 1,
          "dmg": 3,
          "pierce": 1
        },
        {
          "count": 1,
          "dmg": 4,
          "pierce": 2
        },
        {
          "count": 1,
          "dmg": 5,
          "pierce": 3
        }
      ]
    }
  },
  "startWeapon": {
    "type": "spread",
    "level": 1
  },
  "enemies": {
    "scout": {
      "name": "侦察",
      "hp": 3,
      "score": 100,
      "r": 14,
      "speed": 130,
      "fireFrames": 0,
      "drop": 0.25
    },
    "swarm": {
      "name": "蜂群",
      "hp": 2,
      "score": 70,
      "r": 10,
      "speed": 165,
      "fireFrames": 0,
      "drop": 0.2,
      "amp": 60,
      "freq": 0.09
    },
    "gunboat": {
      "name": "炮艇",
      "hp": 12,
      "score": 300,
      "r": 22,
      "speed": 60,
      "fireFrames": 100,
      "drop": 0.6
    },
    "kamikaze": {
      "name": "自爆",
      "hp": 3,
      "score": 150,
      "r": 13,
      "speed": 150,
      "fireFrames": 0,
      "drop": 0.2,
      "blastRadius": 64,
      "homing": 130
    },
    "escort": {
      "name": "护卫",
      "hp": 14,
      "score": 350,
      "r": 24,
      "speed": 50,
      "fireFrames": 70,
      "drop": 0.8
    },
    "boss1": {
      "name": "刻耳柏洛斯",
      "hp": 650,
      "score": 3000,
      "r": 62,
      "speed": 160,
      "fireFrames": 90,
      "drop": 1.0,
      "coreR": 22
    },
    "boss2": {
      "name": "赫利俄斯",
      "hp": 1100,
      "score": 6000,
      "r": 72,
      "speed": 140,
      "fireFrames": 90,
      "drop": 1.0,
      "coreR": 24
    }
  },
  "waves": [
    {
      "id": 1,
      "title": "侦察哨兵",
      "maxFrames": 1800,
      "spawns": [
        {
          "type": "scout",
          "count": 8,
          "startF": 30,
          "every": 45,
          "xs": [
            200,
            1080,
            360,
            920,
            260,
            1020,
            520,
            760
          ]
        }
      ]
    },
    {
      "id": 2,
      "title": "蜂群突袭",
      "maxFrames": 1800,
      "spawns": [
        {
          "type": "swarm",
          "count": 10,
          "startF": 20,
          "every": 26,
          "xs": [
            160,
            1120,
            300,
            980,
            440,
            840,
            580,
            700,
            240,
            1040
          ]
        },
        {
          "type": "scout",
          "count": 4,
          "startF": 260,
          "every": 70,
          "xs": [
            400,
            880,
            640,
            640
          ]
        }
      ]
    },
    {
      "id": 3,
      "title": "炮艇前哨",
      "maxFrames": 1800,
      "spawns": [
        {
          "type": "gunboat",
          "count": 2,
          "startF": 30,
          "every": 200,
          "xs": [
            260,
            1020
          ]
        },
        {
          "type": "swarm",
          "count": 6,
          "startF": 150,
          "every": 40,
          "xs": [
            200,
            1080,
            420,
            860,
            640,
            640
          ]
        }
      ]
    },
    {
      "id": 4,
      "title": "自爆来袭",
      "maxFrames": 2000,
      "spawns": [
        {
          "type": "kamikaze",
          "count": 4,
          "startF": 60,
          "every": 90,
          "xs": [
            360,
            920,
            640,
            640
          ]
        },
        {
          "type": "gunboat",
          "count": 1,
          "startF": 240,
          "every": 0,
          "xs": [
            640
          ]
        },
        {
          "type": "scout",
          "count": 4,
          "startF": 420,
          "every": 45,
          "xs": [
            200,
            1080,
            480,
            800
          ]
        }
      ]
    },
    {
      "id": 5,
      "title": "巡洋舰 刻耳柏洛斯",
      "maxFrames": 7200,
      "boss": true,
      "spawns": [
        {
          "type": "boss1",
          "count": 1,
          "startF": 20,
          "every": 0,
          "xs": [
            640
          ]
        }
      ]
    },
    {
      "id": 6,
      "title": "护卫编队",
      "maxFrames": 2000,
      "spawns": [
        {
          "type": "escort",
          "count": 2,
          "startF": 30,
          "every": 260,
          "xs": [
            360,
            920
          ]
        },
        {
          "type": "swarm",
          "count": 6,
          "startF": 120,
          "every": 40,
          "xs": [
            200,
            1080,
            400,
            880,
            640,
            640
          ]
        },
        {
          "type": "scout",
          "count": 3,
          "startF": 360,
          "every": 50,
          "xs": [
            480,
            800,
            640
          ]
        }
      ]
    },
    {
      "id": 7,
      "title": "混编突防",
      "maxFrames": 2200,
      "spawns": [
        {
          "type": "gunboat",
          "count": 2,
          "startF": 30,
          "every": 220,
          "xs": [
            280,
            1000
          ]
        },
        {
          "type": "kamikaze",
          "count": 4,
          "startF": 120,
          "every": 80,
          "xs": [
            420,
            860,
            640,
            640
          ]
        },
        {
          "type": "swarm",
          "count": 6,
          "startF": 300,
          "every": 36,
          "xs": [
            200,
            1080,
            360,
            920,
            520,
            760
          ]
        }
      ]
    },
    {
      "id": 8,
      "title": "饱和火力",
      "maxFrames": 2200,
      "spawns": [
        {
          "type": "escort",
          "count": 1,
          "startF": 30,
          "every": 0,
          "xs": [
            640
          ]
        },
        {
          "type": "gunboat",
          "count": 2,
          "startF": 200,
          "every": 200,
          "xs": [
            240,
            1040
          ]
        },
        {
          "type": "kamikaze",
          "count": 3,
          "startF": 360,
          "every": 80,
          "xs": [
            400,
            880,
            640
          ]
        },
        {
          "type": "swarm",
          "count": 6,
          "startF": 460,
          "every": 36,
          "xs": [
            200,
            1080,
            480,
            800,
            640,
            640
          ]
        }
      ]
    },
    {
      "id": 9,
      "title": "旗舰前夜",
      "maxFrames": 2400,
      "spawns": [
        {
          "type": "escort",
          "count": 2,
          "startF": 30,
          "every": 240,
          "xs": [
            300,
            980
          ]
        },
        {
          "type": "gunboat",
          "count": 2,
          "startF": 200,
          "every": 200,
          "xs": [
            220,
            1060
          ]
        },
        {
          "type": "kamikaze",
          "count": 4,
          "startF": 300,
          "every": 80,
          "xs": [
            400,
            880,
            640,
            640
          ]
        },
        {
          "type": "swarm",
          "count": 6,
          "startF": 500,
          "every": 34,
          "xs": [
            200,
            1080,
            520,
            760,
            640,
            640
          ]
        }
      ]
    },
    {
      "id": 10,
      "title": "星环旗舰 赫利俄斯",
      "maxFrames": 9000,
      "boss": true,
      "spawns": [
        {
          "type": "boss2",
          "count": 1,
          "startF": 20,
          "every": 0,
          "xs": [
            640
          ]
        }
      ]
    }
  ],
  "combo": {
    "windowFrames": 120,
    "max": 5
  },
  "bonus": {
    "clearBase": 3000,
    "parSeconds": 480,
    "perSecond": 10
  },
  "rank": {
    "S": 100000,
    "A": 70000,
    "B": 45000
  },
  "upgrade": {
    "order": [
      "spread",
      "homing",
      "pierce"
    ],
    "utility": [
      {
        "kind": "life",
        "label": "装甲修复",
        "desc": "生命 +1（上限 4，已满转为 800 分）"
      },
      {
        "kind": "bomb",
        "label": "爆破弹补给",
        "desc": "爆破弹 +1（上限 3，已满转为 600 分）"
      }
    ]
  },
  "export": {
    "cardW": 1200,
    "cardH": 675,
    "historyMax": 10
  },
  "limits": {
    "playerBullets": 240,
    "enemyBullets": 480,
    "particles": 360,
    "drops": 30
  },
  "timing": {
    "firstFrameBudgetMs": 1500
  }
};
})(typeof globalThis !== 'undefined' ? globalThis : window);
