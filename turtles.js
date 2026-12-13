// Stylized appearance references: NOAA Fisheries species accounts.
// The traits are game mechanics, separate from the natural-history descriptions.
const traits={
  leatherback:Object.freeze({zh:'捕食水母的范围扩大 12%', 'zh-Hant':'捕食水母的範圍擴大 12%',en:'12% wider jellyfish catch radius'}),
  green:Object.freeze({zh:'转向反应快 15%', 'zh-Hant':'轉向反應快 15%',en:'15% quicker steering'}),
  hawksbill:Object.freeze({zh:'靠近垃圾时会出现警示', 'zh-Hant':'靠近垃圾時會出現警示',en:'Spots nearby litter with a warning marker'}),
  loggerhead:Object.freeze({zh:'误食后减速时间缩短 30%', 'zh-Hant':'誤食後減速時間縮短 30%',en:'30% less time slowed by litter'})
};
export const TURTLES=Object.freeze({
  leatherback:Object.freeze({trait:traits.leatherback,id:'leatherback',zh:'棱皮龟','zh-Hant':'棱皮龜',en:'Leatherback',latin:'Dermochelys coriacea',description:Object.freeze({zh:'流线形软甲、七道纵向背脊和长鳍，是远洋游泳者。','zh-Hant':'流線形軟甲上有七道縱脊，長鰭肢適合遠洋游動。',en:'A streamlined leathery shell, seven long ridges and sweeping flippers.'}),source:'https://www.fisheries.noaa.gov/species/leatherback-turtle'}),
  green:Object.freeze({trait:traits.green,id:'green',zh:'绿海龟','zh-Hant':'綠海龜',en:'Green turtle',latin:'Chelonia mydas',description:Object.freeze({zh:'小而圆的头、光滑椭圆背甲与四对侧盾；成年后主要吃海草和藻类。','zh-Hant':'頭小而圓，橢圓背甲光滑，兩側有四對盾片。成年後主要吃海草和藻類。',en:'A small rounded head, smooth oval shell and four pairs of side scutes. Adults mainly eat seagrass and algae.'}),source:'https://www.fisheries.noaa.gov/species/green-turtle'}),
  hawksbill:Object.freeze({trait:traits.hawksbill,id:'hawksbill',zh:'玳瑁','zh-Hant':'玳瑁',en:'Hawksbill',latin:'Eretmochelys imbricata',description:Object.freeze({zh:'细长钩喙、琥珀色叠瓦盾片和锯齿状后缘；主要以海绵为食。','zh-Hant':'細長的鈎喙，配上像屋瓦般重疊的琥珀色盾片，背甲後緣有鋸齒。主要吃海綿。',en:'A narrow hooked beak, overlapping amber scutes and a serrated rear edge. Mainly a sponge eater.'}),source:'https://www.fisheries.noaa.gov/species/hawksbill-turtle'}),
  loggerhead:Object.freeze({trait:traits.loggerhead,id:'loggerhead',zh:'赤蠵龟','zh-Hant':'赤蠵龜',en:'Loggerhead',latin:'Caretta caretta',description:Object.freeze({zh:'宽大的头、结实的下颌和红棕色心形背甲，擅长吃硬壳猎物。','zh-Hant':'頭部寬大，背甲呈紅棕色心形。結實的顎部能咬碎硬殼。',en:'A broad head, strong jaws and a reddish heart-shaped shell, adapted to hard-shelled prey.'}),source:'https://www.fisheries.noaa.gov/species/loggerhead-turtle'})
});
export const TURTLE_IDS=Object.freeze(Object.keys(TURTLES));
export const turtleConfig=id=>Object.hasOwn(TURTLES,id)?TURTLES[id]:TURTLES.leatherback;
export const TURTLE_GAME_NOTE=Object.freeze({zh:'游戏中吃水母得分，现实食谱因物种而异。','zh-Hant':'遊戲中吃水母得分。自然環境中，各種海龜的食物不同。',en:'Jellyfish score points here. Real diets vary by species.'});
