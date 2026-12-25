// 碟子、外星人、每一晚、明信片。改文字或難度改這一份

// fall：掉落快慢（1 是普通，越大越慢）；hp：要抓幾次；r：畫面上的大小
export const PLATES = {
  dish:  { name: '小菜碟',   who: '豆豆', note: '最常來的一種。說是來借醬油，借了三百年還沒還。', fall: 1, hp: 1, r: 1 },
  tea:   { name: '茶杯碟',   who: '茶包', note: '開得搖搖晃晃，因為杯子裡的茶還沒喝完。', fall: 1.05, hp: 1, r: 1 },
  cow:   { name: '鐵板盤',   who: '黑胡椒', note: '把牛接走只是想聊天。牛說聊得很累。', fall: 1.2, hp: 1, r: 1.12 },
  soy:   { name: '醬油碟',   who: '醬醬', note: '便當裡的小魚醬油瓶。脾氣急，停一下又衝一下。', fall: 1, hp: 1, r: 0.74 },
  cake:  { name: '蛋糕盤',   who: '奶油', note: '玻璃罩很堅固，要抓兩次。先掀蓋，再收盤。', fall: 1.3, hp: 2, r: 1.05 },
  glass: { name: '剉冰盤',   who: '冰塊', note: '會忽然看不見。它以為閉上眼睛，別人也看不到它。', fall: 1.15, hp: 1, r: 1 },
  lazy:  { name: '轉盤',     who: '三兄弟', note: '抓到會散成三個小碟，三個都說自己是老大。', fall: 1.35, hp: 1, r: 1.35 },
  gold:  { name: '喜餅盤',   who: '湯圓', note: '來發喜餅的。抓到它，會順便帶一個外星人回家。', fall: 1.15, hp: 1, r: 0.92 },
  bowl:  { name: '大碗公',   who: '大廚', note: '外星餐廳的老闆，長年缺人洗碗。', fall: 1, hp: 8, r: 2.15 },
};
export const ORDER = Object.keys(PLATES);

// n：有幾個飛碟；fall：普通碟子從天上到地上要幾秒；gap：隔幾秒來一批；grp：一批幾個；mix：種類比例
export const NIGHTS = [
  { k: '1',  name: '清粥小菜', at: 'hill',  n: 16, fall: 11.5, gap: 2.3, grp: [1, 1, 2],       mix: { dish: 1 } },
  { k: '2',  name: '下午茶',   at: 'hill',  n: 22, fall: 11,   gap: 2.0, grp: [1, 1, 2, 3],    mix: { dish: 3, tea: 3 } },
  { k: '3',  name: '牛排館',   at: 'hill',  n: 25, fall: 10.5,   gap: 1.95, grp: [1, 2, 1, 3],    mix: { dish: 3, tea: 1, cow: 3 } },
  { k: '4',  name: '大碗公',   at: 'hill',  n: 20, fall: 10.5,   gap: 2.3, grp: [1, 1, 2],       mix: { dish: 4, tea: 2, cow: 1 }, boss: 8 },
  { k: '5',  name: '生魚片',   at: 'roof',  n: 30, fall: 10.5, gap: 1.75, grp: [1, 2, 1, 2, 3], mix: { dish: 2, soy: 4, tea: 1 } },
  { k: '6',  name: '生日派對', at: 'roof',  n: 26, fall: 11, gap: 2.45, grp: [1, 1, 2, 3],    mix: { dish: 3, cake: 3, tea: 1 } },
  { k: '7',  name: '元宵夜',   at: 'roof',  n: 33, fall: 10,   gap: 1.75, grp: [1, 2, 3],       mix: { dish: 3, tea: 2, soy: 2 }, lamp: 5 },
  { k: '8',  name: '大碗公加湯', at: 'roof', n: 25, fall: 10.5, gap: 2.2, grp: [1, 1, 2, 3],   mix: { dish: 4, soy: 2, tea: 1, cake: 1 }, boss: 10 },
  { k: '9',  name: '剉冰',     at: 'beach', n: 34, fall: 10,   gap: 1.75, grp: [1, 2, 1, 3],    mix: { dish: 2, glass: 4, soy: 1 } },
  { k: '10', name: '辦桌',     at: 'beach', n: 18, fall: 11.3, gap: 3.7, grp: [1, 1, 2],       mix: { dish: 3, lazy: 3, cow: 1 } },
  { k: '11', name: '吃到飽',   at: 'beach', n: 44, fall: 11,   gap: 2.2,  grp: [1, 2, 3, 2, 4], mix: { dish: 5, tea: 2, cow: 1, soy: 2, cake: 1, glass: 2 }, lamp: 9 },
  { k: '12', name: '最後一攤', at: 'beach', n: 32, fall: 10.2,   gap: 2.05, grp: [1, 2, 1, 3],    mix: { dish: 4, tea: 1, cow: 1, soy: 2, cake: 1, glass: 1 }, boss: 12, lamp: 12 },
];
export const ENDLESS = { k: 'feast', name: '流水席', at: 'hill', n: Infinity, fall: 11.5, gap: 2.2, grp: [1, 1, 2, 2, 3], mix: { dish: 3, tea: 1 }, endless: true };
export const PLACES = { hill: '山坡', roof: '頂樓', beach: '海邊' };
export const nightOf = (k) => (k === 'feast' ? ENDLESS : NIGHTS.find((n) => n.k === k));

export const MAX_LANDED = 5;      // 這麼多個外星人登陸，就會被抓走
export const CLOTH = 12;          // 收幾個碟子，桌巾就能用一次

// 一次圈到幾個
export const FEAST = [[8, '滿漢全席'], [5, '四菜一湯'], [3, '兩菜一湯'], [2, '好事成雙']];
export const feast = (n) => FEAST.find(([m]) => n >= m)?.[1] || '';

// 被抓走以後寄回來的明信片
export const CARDS = [
  { k: 'wash',  from: '洗碗星',   text: '今天洗了三百個碟子。他們說明天還有。' },
  { k: 'soup',  from: '湯泉星',   text: '泡溫泉泡到一半，發現這是一碗湯。' },
  { k: 'photo', from: '排隊星',   text: '他們第一次看到地球人，排隊排了兩光年。' },
  { k: 'farm',  from: '種碟星',   text: '原來碟子是種出來的，要記得澆水。' },
  { k: 'sing',  from: '點歌星',   text: '外星人只會唱一首歌，唱了四個小時。' },
  { k: 'sleep', from: '時差星',   text: '這裡的晚上有一百二十小時，先睡了。' },
];

export const HINT = {
  tap: '點一下飛碟',
  loop: '圈起來，一次抓好幾個',
  cloth: '桌巾好了，按一下全部包起來',
  cake: '先掀蓋，再抓一次',
  lamp: '天燈會燒破網子，別抓',
  bowl: '一直點它，燈全暗就收得走',
  gold: '抓喜餅盤，外星人會回家一個',
};
