// MemeLime's own formats (memeFormats.ts) follow the social cards, then the CC0 animal photos.
import { ANIMAL_TEMPLATES } from './animalTemplates';
import { MEME_FORMATS } from './memeFormats';

export const MEME_TEMPLATES = [
  {
    "id": "social-tweet-card",
    "name": "Tweet / X Post Card",
    "category": "social",
    "tag": "trending",
    "tags": ["social", "social media", "tweet", "twitter", "x"],
    "imageUrl": "./images/social-tweet-card.svg",
    "previewUrl": "./images/social-previews/tweet.svg",
    "fallbackUrl": "./images/social-tweet-card.svg",
    "width": 1080,
    "height": 1080,
    "aspectRatio": "1:1",
    "trendingScore": 198,
    "canvasOnly": true,
    "canvasBgColor": "#ffffff",
    "defaultCaptions": [
      {
        "id": "cap-tweet-template",
        "text": "thinking about deleting the database and moving to the woods",
        "tweetName": "Elon Musk",
        "tweetHandle": "@elonmusk",
        "tweetVerified": true,
        "tweetTheme": "light",
        "tweetTime": "10:42 PM · Oct 8, 2026",
        "tweetMetrics": "💬 14.2K    🔁 62.8K    ❤️ 420.5K    📊 18.2M",
        "tweetMetricsId": "viral",
        "tweetTrendRank": "viral",
        "tweetTopic": "Trending in World",
        "isTweetCard": true,
        "x": 0.5,
        "y": 0.5,
        "width": 0.88,
        "fontSize": 18,
        "color": "#0f1419",
        "stroke": "transparent",
        "strokeWidth": 0,
        "zIndex": 1
      }
    ]
  },
  {
    "id": "social-instagram-card",
    "name": "Instagram Feed Post Card",
    "category": "social",
    "tag": "trending",
    "tags": ["social", "social media", "instagram", "insta", "post"],
    "imageUrl": "./images/social-instagram-card.svg",
    "previewUrl": "./images/social-previews/instagram.svg",
    "fallbackUrl": "./images/social-instagram-card.svg",
    "width": 1080,
    "height": 1080,
    "aspectRatio": "1:1",
    "trendingScore": 195,
    "canvasOnly": true,
    "canvasBgColor": "#ffffff",
    "defaultCaptions": [
      {
        "id": "cap-ig-template",
        "text": "told myself i'd sleep early tonight. it's 3:07 AM and i now know exactly how bricks are made 🧱 no regrets. some regrets.",
        "igUsername": "3am.thoughts",
        "igSubtitle": "Suggested for you",
        "igVerified": false,
        "igHasStoryRing": false,
        "igLikesText": "Liked by 48,213 others",
        "igLikesCount": "48,213",
        "igCommentsCount": "1,204",
        "igRepostsCount": "3,317",
        "igSharesCount": "9,862",
        "igFollowText": "",
        "igTime": "2 hours ago",
        "igTheme": "light",
        "isInstagramCard": true,
        "x": 0.5,
        "y": 0.5,
        "width": 0.88,
        "fontSize": 15,
        "color": "#262626",
        "stroke": "transparent",
        "strokeWidth": 0,
        "zIndex": 1
      }
    ]
  },
  {
    "id": "social-whatsapp-card",
    "name": "WhatsApp Chat Card",
    "category": "social",
    "tag": "trending",
    "tags": ["social", "social media", "whatsapp", "chat", "message"],
    "imageUrl": "./images/social-whatsapp-card.svg",
    "previewUrl": "./images/social-previews/whatsapp.svg",
    "fallbackUrl": "./images/social-whatsapp-card.svg",
    "width": 1080,
    "height": 1080,
    "aspectRatio": "1:1",
    "trendingScore": 192,
    "canvasOnly": true,
    "canvasBgColor": "#efeae2",
    "defaultCaptions": [
      {
        "id": "cap-wa-template",
        "text": "Hi, I need some help.",
        "waContactName": "+91 81210 03003",
        "waStatus": "last seen yesterday at 6:43 PM",
        "waDatePill": "Yesterday",
        "waDirection": "sent",
        "waTicks": "blue",
        "waTime": "12:28 PM",
        "waTheme": "light",
        "waShowHeader": true,
        "waShowFooter": true,
        "waShowDoodles": true,
        "waAvatarBg": "#dfe5e7",
        "waMessages": [
          { "id": "m1", "text": "Hi, I need some help.", "direction": "sent", "time": "12:28 PM", "ticks": "blue" },
          { "id": "m2", "text": "Hello. Are you looking for advertising in newspaper. Please let us know what kind of ad you are looking to advertise. We will reply you shortly", "direction": "received", "time": "12:31 PM", "ticks": "none" },
          { "id": "m3", "text": "Yes", "direction": "sent", "time": "12:31 PM", "ticks": "blue" },
          { "id": "m4", "text": "In English and Gujarati", "direction": "sent", "time": "12:31 PM", "ticks": "blue" },
          { "id": "m5", "text": "??", "direction": "sent", "time": "11:34 AM", "ticks": "blue" },
          { "id": "m6", "text": "We request you to please share the matter along with the newspaper name, date, and city.", "direction": "received", "time": "12:16 PM", "ticks": "none" }
        ],
        "isWhatsAppCard": true,
        "x": 0.5,
        "y": 0.5,
        "width": 0.82,
        "fontSize": 14.5,
        "color": "#111b21",
        "stroke": "transparent",
        "strokeWidth": 0,
        "zIndex": 1
      }
    ]
  },
  ...MEME_FORMATS,
  ...ANIMAL_TEMPLATES,
  {
    "id": "demotivational-poster",
    "name": "Demotivational Poster",
    "category": "popular",
    "tag": "trending",
    "imageUrl": "./images/demotivational-poster.svg",
    "fallbackUrl": "./images/demotivational-poster.svg",
    "rawImageUrl": "./images/demotivational-inner.svg",
    "width": 1000,
    "height": 1000,
    "trendingScore": 95,
    "aspectRatio": "1:1",
    "canvasBgColor": "#000000",
    "demotivational": {
      "enabled": true,
      "title": "PROCRASTINATION",
      "subtitle": "Hard work pays off in the future, laziness pays off now."
    },
    "defaultCaptions": [
      {
        "text": "PROCRASTINATION",
        "x": 0.5,
        "y": 0.81,
        "fontSize": 44,
        "color": "#ffffff",
        "stroke": "transparent",
        "align": "center",
        "fontFamily": "Times New Roman, serif",
        "isDemotivationalTitle": true
      },
      {
        "text": "Hard work pays off in the future, laziness pays off now.",
        "x": 0.5,
        "y": 0.90,
        "fontSize": 18,
        "fontStyle": "italic",
        "color": "#cccccc",
        "stroke": "transparent",
        "align": "center",
        "fontFamily": "Georgia, serif",
        "isDemotivationalSubtitle": true
      }
    ]
  },
  {
    "id": "vs-comparison-split",
    "name": "VS / Comparison (Split Screen)",
    "category": "comparison",
    "tag": "trending",
    "imageUrl": "./images/vs-comparison.svg",
    "fallbackUrl": "./images/vs-comparison.svg",
    "defaultCaptions": [
      {
        "text": "EXPECTATION",
        "x": 0.25,
        "y": 0.12,
        "width": 0.42,
        "height": 0.15,
        "fontSize": 48,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "REALITY",
        "x": 0.75,
        "y": 0.12,
        "width": 0.42,
        "height": 0.15,
        "fontSize": 48,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "How I planned it",
        "x": 0.25,
        "y": 0.88,
        "width": 0.44,
        "height": 0.15,
        "fontSize": 38,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "How it actually shipped",
        "x": 0.75,
        "y": 0.88,
        "width": 0.44,
        "height": 0.15,
        "fontSize": 38,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      }
    ],
    "width": 1200,
    "height": 700,
    "trendingScore": 100
  },
  {
    "id": "drake-approving",
    "name": "Drake Approving",
    "category": "popular",
    "tag": "free",
    "imageUrl": "./images/drake-pointing.jpg",
    "fallbackUrl": "https://i.imgflip.com/30b1gx.jpg",
    "defaultCaptions": [
      {
        "text": "CREATING WITH MEME STUDIO",
        "x": 0.5,
        "y": 0.82,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      }
    ],
    "width": 800,
    "height": 500,
    "trendingScore": 138
  },
  {
    "id": "181913649",
    "name": "Drake Hotline Bling",
    "category": "popular",
    "tag": "free",
    "imageUrl": "./images/drake-smile.jpg",
    "fallbackUrl": "https://i.imgflip.com/30b1gx.jpg",
    "defaultCaptions": [
      {
        "text": "WHEN THE DESIGN IS SPOT ON",
        "x": 0.5,
        "y": 0.82,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      }
    ],
    "width": 800,
    "height": 530,
    "trendingScore": 96
  },
  {
    "id": "87743020",
    "name": "Two Buttons",
    "category": "popular",
    "tag": "free",
    "imageUrl": "https://i.imgflip.com/1g8my4.jpg",
    "defaultCaptions": [
      {
        "text": "TEXT 1",
        "x": 0.5,
        "y": 0.1,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 2",
        "x": 0.5,
        "y": 0.35,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 3",
        "x": 0.5,
        "y": 0.5,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      }
    ],
    "width": 600,
    "height": 880,
    "trendingScore": 134
  },
  {
    "id": "112126428",
    "name": "Distracted Boyfriend",
    "category": "popular",
    "tag": "free",
    "imageUrl": "https://i.imgflip.com/1ur9b0.jpg",
    "defaultCaptions": [
      {
        "text": "NEW SHINY TECH STACK",
        "x": 0.2,
        "y": 0.7,
        "width": 0.3,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "DEVELOPER",
        "x": 0.55,
        "y": 0.65,
        "width": 0.25,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "CURRENT STABLE APP",
        "x": 0.82,
        "y": 0.7,
        "width": 0.3,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      }
    ],
    "width": 1200,
    "height": 800,
    "trendingScore": 140
  },
  {
    "id": "222403160",
    "name": "Bernie I Am Once Again Asking For Your Support",
    "category": "popular",
    "tag": "free",
    "imageUrl": "https://i.imgflip.com/3oevdk.jpg",
    "defaultCaptions": [
      {
        "text": "TEXT 1",
        "x": 0.5,
        "y": 0.1,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 2",
        "x": 0.5,
        "y": 0.8,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      }
    ],
    "width": 750,
    "height": 750,
    "trendingScore": 34
  },
  {
    "id": "217743513",
    "name": "UNO Draw 25 Cards",
    "category": "popular",
    "tag": "free",
    "imageUrl": "https://i.imgflip.com/3lmzyx.jpg",
    "defaultCaptions": [
      {
        "text": "TEXT 1",
        "x": 0.5,
        "y": 0.1,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 2",
        "x": 0.5,
        "y": 0.8,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      }
    ],
    "width": 500,
    "height": 494,
    "trendingScore": 65
  },
  {
    "id": "124822590",
    "name": "Left Exit 12 Off Ramp",
    "category": "popular",
    "tag": "free",
    "imageUrl": "https://i.imgflip.com/22bdq6.jpg",
    "defaultCaptions": [
      {
        "text": "TEXT 1",
        "x": 0.5,
        "y": 0.1,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 2",
        "x": 0.5,
        "y": 0.35,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 3",
        "x": 0.5,
        "y": 0.5,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      }
    ],
    "width": 804,
    "height": 767,
    "trendingScore": 74
  },
  {
    "id": "252600902",
    "name": "Always Has Been",
    "category": "popular",
    "tag": "free",
    "imageUrl": "https://i.imgflip.com/46e43q.png",
    "defaultCaptions": [
      {
        "text": "TEXT 1",
        "x": 0.5,
        "y": 0.1,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 2",
        "x": 0.5,
        "y": 0.8,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      }
    ],
    "width": 960,
    "height": 540,
    "trendingScore": 24
  },
  {
    "id": "322841258",
    "name": "Anakin Padme 4 Panel",
    "category": "popular",
    "tag": "free",
    "imageUrl": "https://i.imgflip.com/5c7lwq.png",
    "defaultCaptions": [
      {
        "text": "TEXT 1",
        "x": 0.5,
        "y": 0.1,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 2",
        "x": 0.5,
        "y": 0.35,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 3",
        "x": 0.5,
        "y": 0.5,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      }
    ],
    "width": 768,
    "height": 768,
    "trendingScore": 15
  },
  {
    "id": "135256802",
    "name": "Epic Handshake",
    "category": "popular",
    "tag": "free",
    "imageUrl": "https://i.imgflip.com/28j0te.jpg",
    "defaultCaptions": [
      {
        "text": "TEXT 1",
        "x": 0.5,
        "y": 0.1,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 2",
        "x": 0.5,
        "y": 0.35,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 3",
        "x": 0.5,
        "y": 0.5,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      }
    ],
    "width": 900,
    "height": 645,
    "trendingScore": 26
  },
  {
    "id": "131087935",
    "name": "Running Away Balloon",
    "category": "popular",
    "tag": "free",
    "imageUrl": "https://i.imgflip.com/261o3j.jpg",
    "defaultCaptions": [
      {
        "text": "TEXT 1",
        "x": 0.5,
        "y": 0.1,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 2",
        "x": 0.5,
        "y": 0.35,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 3",
        "x": 0.5,
        "y": 0.5,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 4",
        "x": 0.5,
        "y": 0.6499999999999999,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 5",
        "x": 0.5,
        "y": 0.8,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      }
    ],
    "width": 761,
    "height": 1024,
    "trendingScore": 60
  },
  {
    "id": "131940431",
    "name": "Gru's Plan",
    "category": "popular",
    "tag": "free",
    "imageUrl": "https://i.imgflip.com/26jxvz.jpg",
    "defaultCaptions": [
      {
        "text": "TEXT 1",
        "x": 0.5,
        "y": 0.1,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 2",
        "x": 0.5,
        "y": 0.35,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 3",
        "x": 0.5,
        "y": 0.5,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 4",
        "x": 0.5,
        "y": 0.6499999999999999,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      }
    ],
    "width": 700,
    "height": 449,
    "trendingScore": 38
  },
  {
    "id": "4087833",
    "name": "Waiting Skeleton",
    "category": "popular",
    "tag": "free",
    "imageUrl": "https://i.imgflip.com/2fm6x.jpg",
    "defaultCaptions": [
      {
        "text": "TEXT 1",
        "x": 0.5,
        "y": 0.1,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 2",
        "x": 0.5,
        "y": 0.8,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      }
    ],
    "width": 298,
    "height": 403,
    "trendingScore": 49
  },
  {
    "id": "80707627",
    "name": "Sad Pablo Escobar",
    "category": "popular",
    "tag": "free",
    "imageUrl": "https://i.imgflip.com/1c1uej.jpg",
    "defaultCaptions": [
      {
        "text": "TEXT 1",
        "x": 0.5,
        "y": 0.1,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 2",
        "x": 0.5,
        "y": 0.35,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 3",
        "x": 0.5,
        "y": 0.5,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      }
    ],
    "width": 720,
    "height": 709,
    "trendingScore": 25
  },
  {
    "id": "129242436",
    "name": "Change My Mind",
    "category": "popular",
    "tag": "free",
    "imageUrl": "https://i.imgflip.com/24y43o.jpg",
    "defaultCaptions": [
      {
        "text": "TEXT 1",
        "x": 0.5,
        "y": 0.1,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 2",
        "x": 0.5,
        "y": 0.8,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      }
    ],
    "width": 482,
    "height": 361,
    "trendingScore": 67
  },
  {
    "id": "97984",
    "name": "Disaster Girl",
    "category": "popular",
    "tag": "free",
    "imageUrl": "https://i.imgflip.com/23ls.jpg",
    "defaultCaptions": [
      {
        "text": "TEXT 1",
        "x": 0.5,
        "y": 0.1,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 2",
        "x": 0.5,
        "y": 0.8,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      }
    ],
    "width": 500,
    "height": 375,
    "trendingScore": 43
  },
  {
    "id": "309868304",
    "name": "Trade Offer",
    "category": "popular",
    "tag": "free",
    "imageUrl": "https://i.imgflip.com/54hjww.jpg",
    "defaultCaptions": [
      {
        "text": "TEXT 1",
        "x": 0.5,
        "y": 0.1,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 2",
        "x": 0.5,
        "y": 0.35,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 3",
        "x": 0.5,
        "y": 0.5,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      }
    ],
    "width": 607,
    "height": 794,
    "trendingScore": 12
  },
  {
    "id": "224015000",
    "name": "Bernie Sanders Once Again Asking",
    "category": "popular",
    "tag": "free",
    "imageUrl": "https://i.imgflip.com/3pdf2w.png",
    "defaultCaptions": [
      {
        "text": "TEXT 1",
        "x": 0.5,
        "y": 0.1,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 2",
        "x": 0.5,
        "y": 0.8,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      }
    ],
    "width": 926,
    "height": 688,
    "trendingScore": 6
  },
  {
    "id": "161865971",
    "name": "Marked Safe From",
    "category": "popular",
    "tag": "free",
    "imageUrl": "https://i.imgflip.com/2odckz.jpg",
    "defaultCaptions": [
      {
        "text": "TEXT 1",
        "x": 0.5,
        "y": 0.1,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 2",
        "x": 0.5,
        "y": 0.8,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      }
    ],
    "width": 618,
    "height": 499,
    "trendingScore": 23
  },
  {
    "id": "124055727",
    "name": "Y'all Got Any More Of That",
    "category": "popular",
    "tag": "free",
    "imageUrl": "https://i.imgflip.com/21uy0f.jpg",
    "defaultCaptions": [
      {
        "text": "TEXT 1",
        "x": 0.5,
        "y": 0.1,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 2",
        "x": 0.5,
        "y": 0.8,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      }
    ],
    "width": 600,
    "height": 471,
    "trendingScore": 23
  },
  {
    "id": "101470",
    "name": "Ancient Aliens",
    "category": "popular",
    "tag": "free",
    "imageUrl": "https://i.imgflip.com/26am.jpg",
    "defaultCaptions": [
      {
        "text": "TEXT 1",
        "x": 0.5,
        "y": 0.1,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 2",
        "x": 0.5,
        "y": 0.8,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      }
    ],
    "width": 500,
    "height": 437,
    "trendingScore": 38
  },
  {
    "id": "438680",
    "name": "Batman Slapping Robin",
    "category": "popular",
    "tag": "free",
    "imageUrl": "https://i.imgflip.com/9ehk.jpg",
    "defaultCaptions": [
      {
        "text": "TEXT 1",
        "x": 0.5,
        "y": 0.1,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 2",
        "x": 0.5,
        "y": 0.8,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      }
    ],
    "width": 400,
    "height": 387,
    "trendingScore": 66
  },
  {
    "id": "91538330",
    "name": "X, X Everywhere",
    "category": "popular",
    "tag": "free",
    "imageUrl": "https://i.imgflip.com/1ihzfe.jpg",
    "defaultCaptions": [
      {
        "text": "TEXT 1",
        "x": 0.5,
        "y": 0.1,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 2",
        "x": 0.5,
        "y": 0.8,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      }
    ],
    "width": 2118,
    "height": 1440,
    "trendingScore": 40
  },
  {
    "id": "102156234",
    "name": "Mocking Spongebob",
    "category": "popular",
    "tag": "free",
    "imageUrl": "https://i.imgflip.com/1otk96.jpg",
    "defaultCaptions": [
      {
        "text": "TEXT 1",
        "x": 0.5,
        "y": 0.1,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 2",
        "x": 0.5,
        "y": 0.8,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      }
    ],
    "width": 502,
    "height": 353,
    "trendingScore": 45
  },
  {
    "id": "61579",
    "name": "One Does Not Simply",
    "category": "popular",
    "tag": "free",
    "imageUrl": "https://i.imgflip.com/1bij.jpg",
    "defaultCaptions": [
      {
        "text": "TEXT 1",
        "x": 0.5,
        "y": 0.1,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 2",
        "x": 0.5,
        "y": 0.8,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      }
    ],
    "width": 568,
    "height": 335,
    "trendingScore": 49
  },
  {
    "id": "79132341",
    "name": "Bike Fall",
    "category": "popular",
    "tag": "free",
    "imageUrl": "https://i.imgflip.com/1b42wl.jpg",
    "defaultCaptions": [
      {
        "text": "TEXT 1",
        "x": 0.5,
        "y": 0.1,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 2",
        "x": 0.5,
        "y": 0.35,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 3",
        "x": 0.5,
        "y": 0.5,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      }
    ],
    "width": 500,
    "height": 680,
    "trendingScore": 14
  },
  {
    "id": "188390779",
    "name": "Woman Yelling At Cat",
    "category": "popular",
    "tag": "free",
    "imageUrl": "https://i.imgflip.com/345v97.jpg",
    "defaultCaptions": [
      {
        "text": "TEXT 1",
        "x": 0.5,
        "y": 0.1,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 2",
        "x": 0.5,
        "y": 0.8,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      }
    ],
    "width": 680,
    "height": 438,
    "trendingScore": 40
  },
  {
    "id": "100777631",
    "name": "Is This A Pigeon",
    "category": "popular",
    "tag": "free",
    "imageUrl": "https://i.imgflip.com/1o00in.jpg",
    "defaultCaptions": [
      {
        "text": "TEXT 1",
        "x": 0.5,
        "y": 0.1,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 2",
        "x": 0.5,
        "y": 0.35,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 3",
        "x": 0.5,
        "y": 0.5,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      }
    ],
    "width": 1587,
    "height": 1425,
    "trendingScore": 24
  },
  {
    "id": "505705955",
    "name": "Absolute Cinema",
    "category": "popular",
    "tag": "free",
    "imageUrl": "https://i.imgflip.com/8d317n.png",
    "defaultCaptions": [
      {
        "text": "TEXT 1",
        "x": 0.5,
        "y": 0.1,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 2",
        "x": 0.5,
        "y": 0.8,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      }
    ],
    "width": 936,
    "height": 725,
    "trendingScore": 2
  },
  {
    "id": "177682295",
    "name": "You Guys are Getting Paid",
    "category": "popular",
    "tag": "free",
    "imageUrl": "https://i.imgflip.com/2xscjb.png",
    "defaultCaptions": [
      {
        "text": "TEXT 1",
        "x": 0.5,
        "y": 0.1,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 2",
        "x": 0.5,
        "y": 0.8,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      }
    ],
    "width": 520,
    "height": 358,
    "trendingScore": 7
  },
  {
    "id": "427308417",
    "name": "0 days without (Lenny, Simpsons)",
    "category": "popular",
    "tag": "free",
    "imageUrl": "https://i.imgflip.com/72epa9.png",
    "defaultCaptions": [
      {
        "text": "TEXT 1",
        "x": 0.5,
        "y": 0.1,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 2",
        "x": 0.5,
        "y": 0.8,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      }
    ],
    "width": 619,
    "height": 403,
    "trendingScore": 4
  },
  {
    "id": "180190441",
    "name": "They're The Same Picture",
    "category": "popular",
    "tag": "free",
    "imageUrl": "https://i.imgflip.com/2za3u1.jpg",
    "defaultCaptions": [
      {
        "text": "TEXT 1",
        "x": 0.5,
        "y": 0.1,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 2",
        "x": 0.5,
        "y": 0.35,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 3",
        "x": 0.5,
        "y": 0.5,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      }
    ],
    "width": 1363,
    "height": 1524,
    "trendingScore": 18
  },
  {
    "id": "93895088",
    "name": "Expanding Brain",
    "category": "popular",
    "tag": "free",
    "imageUrl": "https://i.imgflip.com/1jwhww.jpg",
    "defaultCaptions": [
      {
        "text": "TEXT 1",
        "x": 0.5,
        "y": 0.1,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 2",
        "x": 0.5,
        "y": 0.35,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 3",
        "x": 0.5,
        "y": 0.5,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 4",
        "x": 0.5,
        "y": 0.6499999999999999,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      }
    ],
    "width": 857,
    "height": 1202,
    "trendingScore": 48
  },
  {
    "id": "252758727",
    "name": "Mother Ignoring Kid Drowning In A Pool",
    "category": "popular",
    "tag": "free",
    "imageUrl": "https://i.imgflip.com/46hhvr.jpg",
    "defaultCaptions": [
      {
        "text": "TEXT 1",
        "x": 0.5,
        "y": 0.1,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 2",
        "x": 0.5,
        "y": 0.35,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 3",
        "x": 0.5,
        "y": 0.5,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 4",
        "x": 0.5,
        "y": 0.6499999999999999,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      }
    ],
    "width": 782,
    "height": 1032,
    "trendingScore": 7
  },
  {
    "id": "3218037",
    "name": "This Is Where I'd Put My Trophy If I Had One",
    "category": "popular",
    "tag": "free",
    "imageUrl": "https://i.imgflip.com/1wz1x.jpg",
    "defaultCaptions": [
      {
        "text": "TEXT 1",
        "x": 0.5,
        "y": 0.1,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 2",
        "x": 0.5,
        "y": 0.8,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      }
    ],
    "width": 300,
    "height": 418,
    "trendingScore": 16
  },
  {
    "id": "178591752",
    "name": "Tuxedo Winnie The Pooh",
    "category": "popular",
    "tag": "free",
    "imageUrl": "https://i.imgflip.com/2ybua0.png",
    "defaultCaptions": [
      {
        "text": "TEXT 1",
        "x": 0.5,
        "y": 0.1,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 2",
        "x": 0.5,
        "y": 0.8,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      }
    ],
    "width": 800,
    "height": 582,
    "trendingScore": 28
  },
  {
    "id": "247375501",
    "name": "Buff Doge vs. Cheems",
    "category": "popular",
    "tag": "free",
    "imageUrl": "https://i.imgflip.com/43a45p.png",
    "defaultCaptions": [
      {
        "text": "TEXT 1",
        "x": 0.5,
        "y": 0.1,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 2",
        "x": 0.5,
        "y": 0.35,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 3",
        "x": 0.5,
        "y": 0.5,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 4",
        "x": 0.5,
        "y": 0.6499999999999999,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      }
    ],
    "width": 937,
    "height": 720,
    "trendingScore": 38
  },
  {
    "id": "67452763",
    "name": "Squidward window",
    "category": "popular",
    "tag": "free",
    "imageUrl": "https://i.imgflip.com/145qvv.jpg",
    "defaultCaptions": [
      {
        "text": "TEXT 1",
        "x": 0.5,
        "y": 0.1,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 2",
        "x": 0.5,
        "y": 0.8,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      }
    ],
    "width": 598,
    "height": 420,
    "trendingScore": 6
  },
  {
    "id": "370867422",
    "name": "Megamind peeking",
    "category": "popular",
    "tag": "free",
    "imageUrl": "https://i.imgflip.com/64sz4u.png",
    "defaultCaptions": [
      {
        "text": "TEXT 1",
        "x": 0.5,
        "y": 0.1,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 2",
        "x": 0.5,
        "y": 0.8,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      }
    ],
    "width": 540,
    "height": 540,
    "trendingScore": 10
  },
  {
    "id": "28251713",
    "name": "Oprah You Get A",
    "category": "popular",
    "tag": "free",
    "imageUrl": "https://i.imgflip.com/gtj5t.jpg",
    "defaultCaptions": [
      {
        "text": "TEXT 1",
        "x": 0.5,
        "y": 0.1,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 2",
        "x": 0.5,
        "y": 0.8,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      }
    ],
    "width": 620,
    "height": 465,
    "trendingScore": 22
  },
  {
    "id": "55311130",
    "name": "This Is Fine",
    "category": "popular",
    "tag": "free",
    "imageUrl": "https://i.imgflip.com/wxica.jpg",
    "defaultCaptions": [
      {
        "text": "TEXT 1",
        "x": 0.5,
        "y": 0.1,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 2",
        "x": 0.5,
        "y": 0.8,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      }
    ],
    "width": 580,
    "height": 282,
    "trendingScore": 16
  },
  {
    "id": "316466202",
    "name": "where monkey",
    "category": "popular",
    "tag": "free",
    "imageUrl": "https://i.imgflip.com/58eyvu.png",
    "defaultCaptions": [
      {
        "text": "TEXT 1",
        "x": 0.5,
        "y": 0.1,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 2",
        "x": 0.5,
        "y": 0.8,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      }
    ],
    "width": 1113,
    "height": 629,
    "trendingScore": 6
  },
  {
    "id": "110163934",
    "name": "I Bet He's Thinking About Other Women",
    "category": "popular",
    "tag": "free",
    "imageUrl": "https://i.imgflip.com/1tl71a.jpg",
    "defaultCaptions": [
      {
        "text": "TEXT 1",
        "x": 0.5,
        "y": 0.1,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 2",
        "x": 0.5,
        "y": 0.8,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      }
    ],
    "width": 1654,
    "height": 930,
    "trendingScore": 18
  },
  {
    "id": "533936279",
    "name": "Bell Curve",
    "category": "popular",
    "tag": "free",
    "imageUrl": "https://i.imgflip.com/8tw3vb.png",
    "defaultCaptions": [
      {
        "text": "TEXT 1",
        "x": 0.5,
        "y": 0.1,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 2",
        "x": 0.5,
        "y": 0.35,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 3",
        "x": 0.5,
        "y": 0.5,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      }
    ],
    "width": 675,
    "height": 499,
    "trendingScore": 3
  },
  {
    "id": "77045868",
    "name": "Pawn Stars Best I Can Do",
    "category": "popular",
    "tag": "free",
    "imageUrl": "https://i.imgflip.com/19vcz0.jpg",
    "defaultCaptions": [
      {
        "text": "TEXT 1",
        "x": 0.5,
        "y": 0.1,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 2",
        "x": 0.5,
        "y": 0.8,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      }
    ],
    "width": 624,
    "height": 352,
    "trendingScore": 5
  },
  {
    "id": "195515965",
    "name": "Clown Applying Makeup",
    "category": "popular",
    "tag": "free",
    "imageUrl": "https://i.imgflip.com/38el31.jpg",
    "defaultCaptions": [
      {
        "text": "TEXT 1",
        "x": 0.5,
        "y": 0.1,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 2",
        "x": 0.5,
        "y": 0.35,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 3",
        "x": 0.5,
        "y": 0.5,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 4",
        "x": 0.5,
        "y": 0.6499999999999999,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      }
    ],
    "width": 750,
    "height": 798,
    "trendingScore": 13
  },
  {
    "id": "171305372",
    "name": "Soldier protecting sleeping child",
    "category": "popular",
    "tag": "free",
    "imageUrl": "https://i.imgflip.com/2tzo2k.jpg",
    "defaultCaptions": [
      {
        "text": "TEXT 1",
        "x": 0.5,
        "y": 0.1,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 2",
        "x": 0.5,
        "y": 0.35,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 3",
        "x": 0.5,
        "y": 0.5,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      }
    ],
    "width": 540,
    "height": 440,
    "trendingScore": 4
  },
  {
    "id": "284929871",
    "name": "They don't know",
    "category": "popular",
    "tag": "free",
    "imageUrl": "https://i.imgflip.com/4pn1an.png",
    "defaultCaptions": [
      {
        "text": "TEXT 1",
        "x": 0.5,
        "y": 0.1,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 2",
        "x": 0.5,
        "y": 0.8,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      }
    ],
    "width": 671,
    "height": 673,
    "trendingScore": 4
  },
  {
    "id": "206151308",
    "name": "Spider Man Triple",
    "category": "popular",
    "tag": "free",
    "imageUrl": "https://i.imgflip.com/3eqjd8.jpg",
    "defaultCaptions": [
      {
        "text": "TEXT 1",
        "x": 0.5,
        "y": 0.1,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 2",
        "x": 0.5,
        "y": 0.35,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 3",
        "x": 0.5,
        "y": 0.5,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      }
    ],
    "width": 600,
    "height": 551,
    "trendingScore": 4
  },
  {
    "id": "354700819",
    "name": "Two guys on a bus",
    "category": "popular",
    "tag": "free",
    "imageUrl": "https://i.imgflip.com/5v6gwj.jpg",
    "defaultCaptions": [
      {
        "text": "TEXT 1",
        "x": 0.5,
        "y": 0.1,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 2",
        "x": 0.5,
        "y": 0.8,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      }
    ],
    "width": 762,
    "height": 675,
    "trendingScore": 2
  },
  {
    "id": "148909805",
    "name": "Monkey Puppet",
    "category": "popular",
    "tag": "free",
    "imageUrl": "https://i.imgflip.com/2gnnjh.jpg",
    "defaultCaptions": [
      {
        "text": "TEXT 1",
        "x": 0.5,
        "y": 0.1,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 2",
        "x": 0.5,
        "y": 0.8,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      }
    ],
    "width": 923,
    "height": 768,
    "trendingScore": 23
  },
  {
    "id": "208915813",
    "name": "George Bush 9/11",
    "category": "popular",
    "tag": "free",
    "imageUrl": "https://i.imgflip.com/3gdsh1.jpg",
    "defaultCaptions": [
      {
        "text": "TEXT 1",
        "x": 0.5,
        "y": 0.1,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 2",
        "x": 0.5,
        "y": 0.8,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      }
    ],
    "width": 300,
    "height": 180,
    "trendingScore": 2
  },
  {
    "id": "137501417",
    "name": "Friendship ended",
    "category": "popular",
    "tag": "free",
    "imageUrl": "https://i.imgflip.com/29v4rt.jpg",
    "defaultCaptions": [
      {
        "text": "TEXT 1",
        "x": 0.5,
        "y": 0.1,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 2",
        "x": 0.5,
        "y": 0.8,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      }
    ],
    "width": 800,
    "height": 600,
    "trendingScore": 3
  },
  {
    "id": "163573",
    "name": "Imagination Spongebob",
    "category": "popular",
    "tag": "free",
    "imageUrl": "https://i.imgflip.com/3i7p.jpg",
    "defaultCaptions": [
      {
        "text": "TEXT 1",
        "x": 0.5,
        "y": 0.1,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 2",
        "x": 0.5,
        "y": 0.8,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      }
    ],
    "width": 500,
    "height": 366,
    "trendingScore": 7
  },
  {
    "id": "89370399",
    "name": "Roll Safe Think About It",
    "category": "popular",
    "tag": "free",
    "imageUrl": "https://i.imgflip.com/1h7in3.jpg",
    "defaultCaptions": [
      {
        "text": "TEXT 1",
        "x": 0.5,
        "y": 0.1,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 2",
        "x": 0.5,
        "y": 0.8,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      }
    ],
    "width": 702,
    "height": 395,
    "trendingScore": 34
  },
  {
    "id": "1035805",
    "name": "Boardroom Meeting Suggestion",
    "category": "popular",
    "tag": "free",
    "imageUrl": "https://i.imgflip.com/m78d.jpg",
    "defaultCaptions": [
      {
        "text": "TEXT 1",
        "x": 0.5,
        "y": 0.1,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 2",
        "x": 0.5,
        "y": 0.35,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 3",
        "x": 0.5,
        "y": 0.5,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 4",
        "x": 0.5,
        "y": 0.6499999999999999,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      }
    ],
    "width": 500,
    "height": 649,
    "trendingScore": 41
  },
  {
    "id": "27813981",
    "name": "Hide the Pain Harold",
    "category": "popular",
    "tag": "free",
    "imageUrl": "https://i.imgflip.com/gk5el.jpg",
    "defaultCaptions": [
      {
        "text": "TEXT 1",
        "x": 0.5,
        "y": 0.1,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 2",
        "x": 0.5,
        "y": 0.8,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      }
    ],
    "width": 480,
    "height": 601,
    "trendingScore": 24
  },
  {
    "id": "216523697",
    "name": "All My Homies Hate",
    "category": "popular",
    "tag": "free",
    "imageUrl": "https://i.imgflip.com/3kwur5.jpg",
    "defaultCaptions": [
      {
        "text": "TEXT 1",
        "x": 0.5,
        "y": 0.1,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 2",
        "x": 0.5,
        "y": 0.8,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      }
    ],
    "width": 680,
    "height": 615,
    "trendingScore": 5
  },
  {
    "id": "84341851",
    "name": "Evil Kermit",
    "category": "popular",
    "tag": "free",
    "imageUrl": "https://i.imgflip.com/1e7ql7.jpg",
    "defaultCaptions": [
      {
        "text": "TEXT 1",
        "x": 0.5,
        "y": 0.1,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 2",
        "x": 0.5,
        "y": 0.8,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      }
    ],
    "width": 700,
    "height": 325,
    "trendingScore": 16
  },
  {
    "id": "61556",
    "name": "Grandma Finds The Internet",
    "category": "popular",
    "tag": "free",
    "imageUrl": "https://i.imgflip.com/1bhw.jpg",
    "defaultCaptions": [
      {
        "text": "TEXT 1",
        "x": 0.5,
        "y": 0.1,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 2",
        "x": 0.5,
        "y": 0.8,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      }
    ],
    "width": 640,
    "height": 480,
    "trendingScore": 17
  },
  {
    "id": "119215120",
    "name": "Types of Headaches meme",
    "category": "popular",
    "tag": "free",
    "imageUrl": "https://i.imgflip.com/1yz6z4.jpg",
    "defaultCaptions": [
      {
        "text": "TEXT 1",
        "x": 0.5,
        "y": 0.1,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 2",
        "x": 0.5,
        "y": 0.8,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      }
    ],
    "width": 483,
    "height": 497,
    "trendingScore": 7
  },
  {
    "id": "166969924",
    "name": "Flex Tape",
    "category": "popular",
    "tag": "free",
    "imageUrl": "https://i.imgflip.com/2reqtg.png",
    "defaultCaptions": [
      {
        "text": "TEXT 1",
        "x": 0.5,
        "y": 0.1,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 2",
        "x": 0.5,
        "y": 0.35,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 3",
        "x": 0.5,
        "y": 0.5,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      }
    ],
    "width": 510,
    "height": 572,
    "trendingScore": 7
  },
  {
    "id": "99683372",
    "name": "Sleeping Shaq",
    "category": "popular",
    "tag": "free",
    "imageUrl": "https://i.imgflip.com/1nck6k.jpg",
    "defaultCaptions": [
      {
        "text": "TEXT 1",
        "x": 0.5,
        "y": 0.1,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 2",
        "x": 0.5,
        "y": 0.8,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      }
    ],
    "width": 640,
    "height": 631,
    "trendingScore": 11
  },
  {
    "id": "371619279",
    "name": "Megamind no bitches",
    "category": "popular",
    "tag": "free",
    "imageUrl": "https://i.imgflip.com/65939r.jpg",
    "defaultCaptions": [
      {
        "text": "TEXT 1",
        "x": 0.5,
        "y": 0.1,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 2",
        "x": 0.5,
        "y": 0.8,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      }
    ],
    "width": 674,
    "height": 734,
    "trendingScore": 3
  },
  {
    "id": "133946291",
    "name": "You know, I'm something of a scientist myself",
    "category": "popular",
    "tag": "free",
    "imageUrl": "https://i.imgflip.com/27qxmb.jpg",
    "defaultCaptions": [
      {
        "text": "TEXT 1",
        "x": 0.5,
        "y": 0.1,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 2",
        "x": 0.5,
        "y": 0.8,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      }
    ],
    "width": 1200,
    "height": 600,
    "trendingScore": 2
  },
  {
    "id": "224514655",
    "name": "Anime Girl Hiding from Terminator",
    "category": "popular",
    "tag": "free",
    "imageUrl": "https://i.imgflip.com/3po4m7.jpg",
    "defaultCaptions": [
      {
        "text": "TEXT 1",
        "x": 0.5,
        "y": 0.1,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 2",
        "x": 0.5,
        "y": 0.8,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      }
    ],
    "width": 581,
    "height": 633,
    "trendingScore": 5
  },
  {
    "id": "114585149",
    "name": "Inhaling Seagull",
    "category": "popular",
    "tag": "free",
    "imageUrl": "https://i.imgflip.com/1w7ygt.jpg",
    "defaultCaptions": [
      {
        "text": "TEXT 1",
        "x": 0.5,
        "y": 0.1,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 2",
        "x": 0.5,
        "y": 0.35,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 3",
        "x": 0.5,
        "y": 0.5,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 4",
        "x": 0.5,
        "y": 0.6499999999999999,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      }
    ],
    "width": 1269,
    "height": 2825,
    "trendingScore": 25
  },
  {
    "id": "247113703",
    "name": "A train hitting a school bus",
    "category": "popular",
    "tag": "free",
    "imageUrl": "https://i.imgflip.com/434i5j.png",
    "defaultCaptions": [
      {
        "text": "TEXT 1",
        "x": 0.5,
        "y": 0.1,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 2",
        "x": 0.5,
        "y": 0.8,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      }
    ],
    "width": 920,
    "height": 1086,
    "trendingScore": 6
  },
  {
    "id": "234202281",
    "name": "AJ Styles & Undertaker",
    "category": "popular",
    "tag": "free",
    "imageUrl": "https://i.imgflip.com/3vfrmx.jpg",
    "defaultCaptions": [
      {
        "text": "TEXT 1",
        "x": 0.5,
        "y": 0.1,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 2",
        "x": 0.5,
        "y": 0.8,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      }
    ],
    "width": 933,
    "height": 525,
    "trendingScore": 4
  },
  {
    "id": "221578498",
    "name": "Grant Gustin over grave",
    "category": "popular",
    "tag": "free",
    "imageUrl": "https://i.imgflip.com/3nx72a.png",
    "defaultCaptions": [
      {
        "text": "TEXT 1",
        "x": 0.5,
        "y": 0.1,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 2",
        "x": 0.5,
        "y": 0.8,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      }
    ],
    "width": 500,
    "height": 475,
    "trendingScore": 6
  },
  {
    "id": "129315248",
    "name": "No - Yes",
    "category": "popular",
    "tag": "free",
    "imageUrl": "https://i.imgflip.com/24zoa8.jpg",
    "defaultCaptions": [
      {
        "text": "TEXT 1",
        "x": 0.5,
        "y": 0.1,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 2",
        "x": 0.5,
        "y": 0.8,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      }
    ],
    "width": 429,
    "height": 343,
    "trendingScore": 3
  },
  {
    "id": "187102311",
    "name": "Three-headed Dragon",
    "category": "popular",
    "tag": "free",
    "imageUrl": "https://i.imgflip.com/33e92f.jpg",
    "defaultCaptions": [
      {
        "text": "TEXT 1",
        "x": 0.5,
        "y": 0.1,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 2",
        "x": 0.5,
        "y": 0.35,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 3",
        "x": 0.5,
        "y": 0.5,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 4",
        "x": 0.5,
        "y": 0.6499999999999999,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      }
    ],
    "width": 680,
    "height": 544,
    "trendingScore": 5
  },
  {
    "id": "110133729",
    "name": "spiderman pointing at spiderman",
    "category": "popular",
    "tag": "free",
    "imageUrl": "https://i.imgflip.com/1tkjq9.jpg",
    "defaultCaptions": [
      {
        "text": "TEXT 1",
        "x": 0.5,
        "y": 0.1,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 2",
        "x": 0.5,
        "y": 0.8,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      }
    ],
    "width": 800,
    "height": 450,
    "trendingScore": 6
  },
  {
    "id": "142009471",
    "name": "is this butterfly",
    "category": "popular",
    "tag": "free",
    "imageUrl": "https://i.imgflip.com/2cjr7j.jpg",
    "defaultCaptions": [
      {
        "text": "TEXT 1",
        "x": 0.5,
        "y": 0.1,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 2",
        "x": 0.5,
        "y": 0.35,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 3",
        "x": 0.5,
        "y": 0.5,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      }
    ],
    "width": 1587,
    "height": 1425,
    "trendingScore": 3
  },
  {
    "id": "145139900",
    "name": "Scooby doo mask reveal",
    "category": "popular",
    "tag": "free",
    "imageUrl": "https://i.imgflip.com/2eeunw.jpg",
    "defaultCaptions": [
      {
        "text": "TEXT 1",
        "x": 0.5,
        "y": 0.1,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 2",
        "x": 0.5,
        "y": 0.35,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 3",
        "x": 0.5,
        "y": 0.5,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 4",
        "x": 0.5,
        "y": 0.6499999999999999,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      }
    ],
    "width": 720,
    "height": 960,
    "trendingScore": 3
  },
  {
    "id": "155067746",
    "name": "Surprised Pikachu",
    "category": "popular",
    "tag": "free",
    "imageUrl": "https://i.imgflip.com/2kbn1e.jpg",
    "defaultCaptions": [
      {
        "text": "TEXT 1",
        "x": 0.5,
        "y": 0.1,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 2",
        "x": 0.5,
        "y": 0.35,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      },
      {
        "text": "TEXT 3",
        "x": 0.5,
        "y": 0.5,
        "width": 0.8,
        "height": 0.2,
        "fontSize": 45,
        "color": "#ffffff",
        "stroke": "#000000",
        "align": "center"
      }
    ],
    "width": 1893,
    "height": 1893,
    "trendingScore": 25
  },
  {
    id: 'desi-wifi-hairstyle',
    name: 'Strong Hairstyle',
    category: 'desi',
    tag: 'free',
    imageUrl: './images/desi-wifi-hairstyle.jpg',
    defaultCaptions: [
      { text: 'WHEN YOUR WIFI SIGNAL IS WEAK', x: 0.5, y: 0.08, width: 0.9, height: 0.2, fontSize: 45, color: '#ffffff', stroke: '#000000', align: 'center' },
      { text: 'BUT YOUR HAIRSTYLE IS STRONG', x: 0.5, y: 0.18, width: 0.9, height: 0.2, fontSize: 45, color: '#ffffff', stroke: '#000000', align: 'center' }
    ],
    width: 650,
    height: 820,
    trendingScore: 132
  },
  {
    id: 'srk-darr-hakla',
    name: 'SRK Darr Hakla',
    category: 'desi',
    tag: 'free',
    imageUrl: './images/sunny-deol-hugging-juhi-chawla-angry-shahrukh-khan-1024x1024.jpg',
    defaultCaptions: [
      { text: 'K-K-K-KIRAN', x: 0.5, y: 0.85, width: 0.8, height: 0.2, fontSize: 45, color: '#ffffff', stroke: '#000000', align: 'center' }
    ],
    width: 1024,
    height: 1024,
    trendingScore: 94
  },
  {
    id: 'srk-kaash',
    name: 'Kaash Main Tumhari Jagah Hota',
    category: 'desi',
    tag: 'free',
    imageUrl: './images/kaash-kaash-mai-tumhari-jagah-hota-1024x515.jpg',
    defaultCaptions: [
      { text: 'KAASH MAIN TUMHARI JAGAH HOTA', x: 0.5, y: 0.85, width: 0.8, height: 0.2, fontSize: 45, color: '#ffffff', stroke: '#000000', align: 'center' }
    ],
    width: 1024,
    height: 515,
    trendingScore: 93
  },
  {
    id: 'akshay-funny-crying',
    name: 'Akshay Kumar Crying',
    category: 'desi',
    tag: 'free',
    imageUrl: './images/Akshay-Kumar-funny-crying-1024x664.webp',
    defaultCaptions: [
      { text: 'WHEN THE BUG IS FINALLY FIXED', x: 0.5, y: 0.15, width: 0.8, height: 0.2, fontSize: 45, color: '#ffffff', stroke: '#000000', align: 'center' }
    ],
    width: 1024,
    height: 664,
    trendingScore: 130
  },
  {
    id: 'akshay-lekin-ye-sala',
    name: 'Lekin Ye Sala Kar Kya Raha Hai',
    category: 'desi',
    tag: 'free',
    imageUrl: './images/Lekin-ye-sala-kar-kya-raha-hai-yaha-1024x576.webp',
    defaultCaptions: [
      { text: 'LEKIN YE SALA KAR KYA RAHA HAI YAHA', x: 0.5, y: 0.85, width: 0.8, height: 0.2, fontSize: 45, color: '#ffffff', stroke: '#000000', align: 'center' }
    ],
    width: 1024,
    height: 576,
    trendingScore: 97
  },
  {
    id: 'akshay-disguised',
    name: 'Akshay Kumar Disguised',
    category: 'desi',
    tag: 'free',
    imageUrl: './images/akshay-kumar-disguised-reaction-1024x955.jpg',
    defaultCaptions: [
      { text: 'ME PRETENDING TO UNDERSTAND THE CODE', x: 0.5, y: 0.85, width: 0.8, height: 0.2, fontSize: 45, color: '#ffffff', stroke: '#000000', align: 'center' }
    ],
    width: 1024,
    height: 955,
    trendingScore: 96
  },
  {
    id: 'akshay-slapping',
    name: 'Akshay Slapping Rajpal',
    category: 'desi',
    tag: 'free',
    imageUrl: './images/akshay-kumar-slapping-rajpal-yadav-1024x575.jpg',
    defaultCaptions: [
      { text: 'WHEN SOMEONE PUSHES TO MASTER', x: 0.5, y: 0.15, width: 0.8, height: 0.2, fontSize: 45, color: '#ffffff', stroke: '#000000', align: 'center' }
    ],
    width: 1024,
    height: 575,
    trendingScore: 95
  },
  {
    id: 'nirlaj-tu-phir-aa-gaya',
    name: 'Nirlaj Tu Phir Aa Gaya',
    category: 'desi',
    tag: 'free',
    imageUrl: './images/Nirlaj-Tu-Phir-Aa-Gaya-popular-indian-meme-templates-300x200.jpg',
    defaultCaptions: [
      { text: 'NIRLAJ TU PHIR AA GAYA', x: 0.5, y: 0.85, width: 0.8, height: 0.2, fontSize: 45, color: '#ffffff', stroke: '#000000', align: 'center' }
    ],
    width: 600,
    height: 400,
    trendingScore: 98
  },
  {
    id: 'meri-taraf-mat-dekhiye',
    name: 'Meri Taraf Mat Dekhiye',
    category: 'desi',
    tag: 'free',
    imageUrl: './images/meri-taraf-mat-dekhiye-main-aapki-koi-sahayata-nahi-kar-paunga-popular-indian-meme-templates-300x225.jpg',
    defaultCaptions: [
      { text: 'MERI TARAF MAT DEKHIYE...', x: 0.5, y: 0.15, width: 0.8, height: 0.2, fontSize: 45, color: '#ffffff', stroke: '#000000', align: 'center' },
      { text: 'MAIN AAPKI KOI SAHAYATA NAHI KAR PAUNGA', x: 0.5, y: 0.85, width: 0.8, height: 0.2, fontSize: 45, color: '#ffffff', stroke: '#000000', align: 'center' }
    ],
    width: 600,
    height: 450,
    trendingScore: 97
  },
  {
    id: 'aap-chahe-to-quit',
    name: 'Aap Chahe To Quit Kr Skte Hai',
    category: 'desi',
    tag: 'free',
    imageUrl: './images/aap-chahe-to-quit-kr-skte-hai-popular-indian-meme-templates-300x169.jpg',
    defaultCaptions: [
      { text: 'AAP CHAHE TO QUIT KAR SAKTE HAIN', x: 0.5, y: 0.85, width: 0.8, height: 0.2, fontSize: 45, color: '#ffffff', stroke: '#000000', align: 'center' }
    ],
    width: 600,
    height: 338,
    trendingScore: 95
  },
  {
    id: 'arjun-kapoor-angry',
    name: 'Arjun Kapoor Angry',
    category: 'desi',
    tag: 'free',
    imageUrl: './images/arjun-kapoor-angry-1024x1018.webp',
    defaultCaptions: [
      { text: 'WHEN THE CODE DOES NOT COMPILE', x: 0.5, y: 0.15, width: 0.8, height: 0.2, fontSize: 45, color: '#ffffff', stroke: '#000000', align: 'center' }
    ],
    width: 1024,
    height: 1018,
    trendingScore: 99
  },
  {
    id: 'james-doakes-staring',
    name: 'James Doakes Staring',
    category: 'desi',
    tag: 'free',
    imageUrl: './images/James-Doakes-Staring-1024x890.webp',
    defaultCaptions: [
      { text: 'SURPRISE MF', x: 0.5, y: 0.85, width: 0.8, height: 0.2, fontSize: 45, color: '#ffffff', stroke: '#000000', align: 'center' }
    ],
    width: 1024,
    height: 890,
    trendingScore: 98
  },
  {
    id: 'aura-farming-kid',
    name: 'Aura Farming Kid',
    category: 'desi',
    tag: 'free',
    imageUrl: './images/aura-farming-kid.webp',
    defaultCaptions: [
      { text: 'ME EXPLAINING HOW I FIXED THE BUG', x: 0.5, y: 0.15, width: 0.8, height: 0.2, fontSize: 45, color: '#ffffff', stroke: '#000000', align: 'center' }
    ],
    width: 800,
    height: 800,
    trendingScore: 97
  },
  {
    id: 'magnus-carlsen-table-slam',
    name: 'Magnus Carlsen Table Slam',
    category: 'desi',
    tag: 'free',
    imageUrl: './images/Magnus-Carlsen-table-slam-1024x419.webp',
    defaultCaptions: [
      { text: 'WHEN YOU LOSE PRODUCTION DATABASE', x: 0.5, y: 0.15, width: 0.8, height: 0.2, fontSize: 45, color: '#ffffff', stroke: '#000000', align: 'center' }
    ],
    width: 1024,
    height: 419,
    trendingScore: 96
  },
  {
    id: 'drake',
    name: 'Drake Hotline Bling',
    category: 'reaction',
    tag: 'free',
    imageUrl: 'https://api.memegen.link/images/drake.png',
    fallbackUrl: 'https://imgflip.com/s/meme/Drake-Hotline-Bling.jpg',
    defaultCaptions: [
      { text: 'Using default templates', x: 0.65, y: 0.25, width: 0.3, height: 0.2, fontSize: 45, color: '#ffffff', stroke: '#000000', align: 'center' },
      { text: 'Creating custom memes with ant-editor', x: 0.65, y: 0.75, width: 0.3, height: 0.2, fontSize: 45, color: '#ffffff', stroke: '#000000', align: 'center' }
    ],
    width: 600,
    height: 600,
    trendingScore: 99
  },
  {
    id: 'distracted-bf',
    name: 'Distracted Boyfriend',
    category: 'comparison',
    tag: 'free',
    imageUrl: 'https://api.memegen.link/images/disastergirl.png',
    fallbackUrl: 'https://imgflip.com/s/meme/Distracted-Boyfriend.jpg',
    defaultCaptions: [
      { text: 'New Shiny Tech Stack', x: 0.2, y: 0.7, width: 0.3, height: 0.2, fontSize: 45, color: '#ffffff', stroke: '#000000', align: 'center' },
      { text: 'Developer', x: 0.55, y: 0.65, width: 0.25, height: 0.2, fontSize: 45, color: '#ffffff', stroke: '#000000', align: 'center' },
      { text: 'Current Stable App', x: 0.82, y: 0.7, width: 0.3, height: 0.2, fontSize: 45, color: '#ffffff', stroke: '#000000', align: 'center' }
    ],
    width: 800,
    height: 533,
    trendingScore: 95
  },
  {
    id: 'two-buttons',
    name: 'Two Buttons',
    category: 'comparison',
    tag: 'free',
    imageUrl: 'https://api.memegen.link/images/two-buttons.png',
    defaultCaptions: [
      { text: 'Fix bugs in production', x: 0.22, y: 0.16, width: 0.25, height: 0.15, fontSize: 45, color: '#000000', stroke: 'transparent', align: 'center' },
      { text: 'Rewrite app from scratch', x: 0.52, y: 0.12, width: 0.25, height: 0.15, fontSize: 45, color: '#000000', stroke: 'transparent', align: 'center' }
    ],
    width: 600,
    height: 900,
    trendingScore: 94
  },
  {
    id: 'change-my-mind',
    name: 'Change My Mind',
    category: 'reaction',
    tag: 'free',
    imageUrl: 'https://api.memegen.link/images/change-my-mind.png',
    defaultCaptions: [
      { text: 'Memes are the highest form of communication.\nChange my mind.', x: 0.48, y: 0.65, width: 0.45, height: 0.25, fontSize: 45, color: '#000000', stroke: 'transparent', align: 'center' }
    ],
    width: 768,
    height: 512,
    trendingScore: 91
  },
  {
    id: 'expanding-brain',
    name: 'Expanding Brain',
    category: 'multi-panel',
    tag: 'pro',
    imageUrl: 'https://api.memegen.link/images/brain.png',
    defaultCaptions: [
      { text: 'Writing plain text', x: 0.25, y: 0.12, width: 0.4, height: 0.2, fontSize: 45, color: '#000000', stroke: 'transparent', align: 'center' },
      { text: 'Using emojis', x: 0.25, y: 0.37, width: 0.4, height: 0.2, fontSize: 45, color: '#000000', stroke: 'transparent', align: 'center' },
      { text: 'Making a meme', x: 0.25, y: 0.62, width: 0.4, height: 0.2, fontSize: 45, color: '#000000', stroke: 'transparent', align: 'center' },
      { text: 'Building a Meme Maker App', x: 0.25, y: 0.87, width: 0.4, height: 0.2, fontSize: 45, color: '#000000', stroke: 'transparent', align: 'center' }
    ],
    width: 857,
    height: 1200,
    trendingScore: 98
  },
  {
    id: 'woman-cat',
    name: 'Woman Yelling at Cat',
    category: 'reaction',
    tag: 'free',
    imageUrl: 'https://api.memegen.link/images/woman-cat.png',
    defaultCaptions: [
      { text: 'YOU SAID YOU WOULD BE DONE IN 5 MINS!!', x: 0.25, y: 0.15, width: 0.45, height: 0.2, fontSize: 45, color: '#ffffff', stroke: '#000000', align: 'center' },
      { text: 'npm run build', x: 0.75, y: 0.15, width: 0.45, height: 0.2, fontSize: 45, color: '#ffffff', stroke: '#000000', align: 'center' }
    ],
    width: 600,
    height: 400,
    trendingScore: 96
  },
  {
    id: 'doge',
    name: 'Doge Classic',
    category: 'classic',
    tag: 'free',
    imageUrl: 'https://api.memegen.link/images/doge.png',
    defaultCaptions: [
      { text: 'much code', x: 0.2, y: 0.15, width: 0.3, height: 0.15, fontSize: 45, color: '#ff0055', stroke: '#ffffff', align: 'center' },
      { text: 'so reaction', x: 0.7, y: 0.25, width: 0.3, height: 0.15, fontSize: 45, color: '#00ccff', stroke: '#ffffff', align: 'center' },
      { text: 'very meme app', x: 0.25, y: 0.75, width: 0.3, height: 0.15, fontSize: 45, color: '#ffcc00', stroke: '#000000', align: 'center' }
    ],
    width: 600,
    height: 600,
    trendingScore: 92
  },
  {
    id: 'roll-safe',
    name: 'Roll Safe (Think About It)',
    category: 'reaction',
    tag: 'free',
    imageUrl: 'https://api.memegen.link/images/rollsafe.png',
    defaultCaptions: [
      { text: "Can't get bugs if you don't write code", x: 0.5, y: 0.1, width: 0.9, height: 0.2, fontSize: 45, color: '#ffffff', stroke: '#000000', align: 'center' }
    ],
    width: 700,
    height: 500,
    trendingScore: 89
  },
  {
    id: 'trade-offer',
    name: 'Trade Offer',
    category: 'comparison',
    tag: 'pro',
    imageUrl: 'https://api.memegen.link/images/trade-offer.png',
    defaultCaptions: [
      { text: 'i receive: your feedback', x: 0.25, y: 0.35, width: 0.4, height: 0.2, fontSize: 45, color: '#ffffff', stroke: '#000000', align: 'center' },
      { text: 'you receive: viral meme', x: 0.75, y: 0.35, width: 0.4, height: 0.2, fontSize: 45, color: '#ffffff', stroke: '#000000', align: 'center' }
    ],
    width: 600,
    height: 600,
  },
  {
    id: 'custom-mirror-selfie',
    name: 'Mirror Selfie',
    category: 'custom',
    tag: 'free',
    imageUrl: './images/custom-mirror-selfie-new.jpg',
    defaultCaptions: [
      { text: 'LOOKING FRESH', x: 0.5, y: 0.85, width: 0.8, height: 0.2, fontSize: 45, color: '#ffffff', stroke: '#000000', align: 'center' }
    ],
    width: 800,
    height: 1000,
    trendingScore: 0
  }
];

export const VIDEO_MEME_TEMPLATES = [
  {
    id: 'vibing-cat-vid',
    name: 'Vibing Cat Dance',
    category: 'reaction',
    tag: 'free',
    mediaType: 'video',
    imageUrl: 'https://vjs.zencdn.net/v/oceans.mp4',
    posterUrl: 'https://api.memegen.link/images/cat.png',
    defaultCaptions: [
      { text: 'WHEN THE CODE WORKS ON FIRST TRY', x: 0.5, y: 0.15, fontSize: 45, color: '#ffffff', stroke: '#000000', align: 'center' },
      { text: 'ME DANCING AT 3 AM', x: 0.5, y: 0.85, fontSize: 45, color: '#ffffff', stroke: '#000000', align: 'center' }
    ],
    width: 800,
    height: 450,
    trendingScore: 99
  },
  {
    id: 'pedro-raccoon-vid',
    name: 'Pedro Raccoon Spinning',
    category: 'reaction',
    tag: 'free',
    mediaType: 'video',
    imageUrl: 'https://media.w3.org/2010/05/sintel/trailer.mp4',
    posterUrl: 'https://api.memegen.link/images/doge.png',
    defaultCaptions: [
      { text: 'PEDRO PEDRO PEDRO', x: 0.5, y: 0.15, fontSize: 45, color: '#ffff00', stroke: '#000000', align: 'center' }
    ],
    width: 800,
    height: 450,
    trendingScore: 98
  },
  {
    id: 'gigachad-vid',
    name: 'Gigachad Meme',
    category: 'classic',
    tag: 'free',
    mediaType: 'video',
    imageUrl: 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4',
    posterUrl: 'https://api.memegen.link/images/gigachad.png',
    defaultCaptions: [
      { text: 'AVERAGE MEME ENTHUSIAST', x: 0.5, y: 0.15, fontSize: 45, color: '#ffffff', stroke: '#000000', align: 'center' },
      { text: 'YES I BUILT THIS MEME APP', x: 0.5, y: 0.85, fontSize: 45, color: '#ffffff', stroke: '#000000', align: 'center' }
    ],
    width: 800,
    height: 450,
    trendingScore: 97
  },
  {
    id: 'dicaprio-toast-vid',
    name: 'Leonardo DiCaprio Toast',
    category: 'reaction',
    tag: 'free',
    mediaType: 'video',
    imageUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoytimes.mp4',
    posterUrl: 'https://api.memegen.link/images/drake.png',
    defaultCaptions: [
      { text: 'CHEERS TO ANOTHER SUCCESSFUL BUILD', x: 0.5, y: 0.85, fontSize: 45, color: '#ffffff', stroke: '#000000', align: 'center' }
    ],
    width: 800,
    height: 450,
    trendingScore: 95
  },
  {
    id: 'coffin-dance-vid',
    name: 'Coffin Dance Meme',
    category: 'classic',
    tag: 'free',
    mediaType: 'video',
    imageUrl: 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerMeltdowns.mp4',
    posterUrl: 'https://api.memegen.link/images/rollsafe.png',
    defaultCaptions: [
      { text: 'WHEN YOU PUSH UNTESTED CODE TO PROD', x: 0.5, y: 0.15, fontSize: 45, color: '#ffffff', stroke: '#000000', align: 'center' }
    ],
    width: 800,
    height: 450,
    trendingScore: 96
  }
];

export const LAYOUT_OPTIONS = [
  { id: '1-panel', name: 'Blank Canvas', slots: 1 },
  { id: '2-vert', name: '2 Panels (Top/Bottom)', slots: 2 },
  { id: '2-horiz', name: '2 Panels (Side-by-Side)', slots: 2 },
  { id: '3-stacked', name: '3 Panels (Top/Bottom)', slots: 3 },
  { id: '3-horiz', name: '3 Panels (Side-by-Side)', slots: 3 },
  { id: '4-grid', name: '4 Panels (2x2 Grid)', slots: 4 },
  { id: '3-hybrid', name: '3 Panels (1 Top / 2 Bottom)', slots: 3 }
];

export const CATEGORIES = [
  { id: 'all', label: 'All Templates' },
  { id: 'trending', label: '🔥 Trending' },
  { id: 'social', label: '📱 Social Media' },
  { id: 'desi', label: '🇮🇳 Desi' },
  { id: 'reaction', label: '🎭 Reaction' },
  { id: 'comparison', label: '⚖️ Comparison' },
  { id: 'multi-panel', label: '🧱 Multi-Panel' },
  { id: 'classic', label: '⭐ Classic' },
  { id: 'custom', label: '📸 Custom' }
];
