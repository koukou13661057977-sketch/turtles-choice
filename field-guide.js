// In-game field notes. Habitat membership follows the encounter list, including perches.
import {banks,schools} from './fauna.js?v=4.0.0-release';
import {TURTLES} from './turtles.js?v=4.0.0-release';
const records=[
  ["clown","小丑鱼","小丑魚","Clownfish","看准三条白带，它一转身就钻进了海葵。","看準三條白帶，牠一轉身就鑽進了海葵。","Watch the three white bands duck between the anemone’s tentacles."],
  ["tang","蓝倒吊","藍倒吊","Blue tang","蓝背上有一道黑色弧线。转身时，黄尾会先闪一下。","藍背上有一道黑色弧線。轉身時，黃尾會先閃一下。","A dark arc runs along its blue back. Watch the yellow tail flash as it turns."],
  ["butterfly","蝴蝶鱼","蝴蝶魚","Butterflyfish","黄身、尖嘴，黑带从眼前穿过。附近往往还有一条。","黃身、尖嘴，黑帶從眼前穿過。附近往往還有一條。","Look for a black stripe across the eye and a pointed snout. Its partner is often close by."],
  ["banner","马夫鱼","馬夫魚","Bannerfish","黑白相间，背鳍拖出一根长长的白飘带。","黑白相間，背鰭拖出一根長長的白飄帶。","A long white streamer trails from the fin above the black bands."],
  ["parrot","鹦嘴鱼","鸚嘴魚","Parrotfish","靠近礁石时会低下头。浅色的嘴像一把小钳子。","靠近礁石時會低下頭。淺色的嘴像一把小鉗子。","It dips its head near the reef. Look closely at that pale beak."],
  ["snapper","红笛鲷","紅笛鯛","Red snapper","红色鱼群从浅滩游到沉港，转弯时露出浅色的肚皮。","紅色魚群從淺灘游到沉港，轉彎時露出淺色的肚皮。","These red fish flash pale bellies as they bank, from the shallows to the wreck."],
  ["chromis","蓝绿雀鲷","藍綠雀鯛","Green chromis","小小的青绿光点在珊瑚上方散开，转眼又聚成一团。","小小的青綠光點在珊瑚上方散開，轉眼又聚成一團。","A cloud of tiny turquoise fish opens and closes above the coral."],
  ["anthias","花鮨","花鮨","Anthias","橘红色的鱼群从两边游来，在头顶汇合。","橘紅色的魚群從兩邊游來，在頭頂匯合。","Two streams of orange fish meet overhead."],
  ["cardinal","天竺鲷","天竺鯛","Cardinalfish","身体中间有一道暗红线。留心海草和舷窗旁的小群鱼。","身體中間有一道暗紅線。留心海草和舷窗旁的小群魚。","A wine-red stripe runs down each flank. Check the grass and the portholes."],
  ["mackerel","鲭鱼","鯖魚","Mackerel","背上有一排深纹。珊瑚花园里的大漩涡，外圈就是它们。","背上有一排深紋。珊瑚花園裏的大漩渦，外圈就是牠們。","Dark bars cross a silver back. Look for them circling above the coral."],
  ["barracuda","梭鱼","梭魚","Barracuda","身子细长，几条并排掠过船舷，一转弯就露出银亮的侧面。","身子細長，幾條並排掠過船舷，一轉彎就露出銀亮的側面。","Long silver flanks glint as the school rounds the hull."],
  ["grouper","石斑鱼","石斑魚","Grouper","厚嘴、褐斑，游得很慢，在暗舱里容易看成一块旧木头。","厚嘴、褐斑，游得很慢，在暗艙裏容易看成一塊舊木頭。","With its mottled brown sides, a slow grouper almost passes for timber inside the wreck."],
  ["ray","魟鱼","魟魚","Stingray","先看沙地上的细尾巴。等胸鳍掀起，整条鱼就离开了海底。","先看沙地上的細尾巴。等胸鰭掀起，整條魚就離開了海底。","Find the thin tail on the sand. A ripple along the fins lifts the ray off the bottom."],
  ["manta","蝠鲼","蝠鱝","Manta ray","橙光被遮住时抬头看。嘴边那对卷起来的鳍也能帮你认出它。","橙光被遮住時抬頭看。嘴邊那對捲起的鰭也能幫你認出牠。","Look up when the sunset dims. Two curled fins flank the mouth."],
  ["seahorse","海马","海馬","Seahorse","橙色的身子直立着，尾尖卷成小圈，贴着草茎来回摇。","橙色的身子直立着，尾尖捲成小圈，貼着草莖來回搖。","Its orange body rocks upright, a tiny loop of tail curled around a stem."],
  ["dragon","叶海龙","葉海龍","Leafy seadragon","数一数草叶之间的小眼睛。带着长嘴的那片“叶子”会动。","數一數草葉之間的小眼睛。帶着長嘴的那片「葉子」會動。","Look for an eye among the fronds. The leaf with the long snout swims."],
  ["slug","海蛞蝓","海蛞蝓","Sea slug","紫色背上竖着两根金色小角，身后还带着一簇粉色的鳃。","紫色背上豎着兩根金色小角，身後還帶着一簇粉色的鰓。","Two gold tips at the front, a tuft of pink gills at the back. Watch the purple edge ripple."],
  ["hermit","寄居蟹","寄居蟹","Hermit crab","螺壳走起来了。把它转过来，能看见壳口伸出的小钳子。","螺殼走起來了。把牠轉過來，能看見殼口伸出的小鉗子。","A walking shell! Turn it around to see the little claws underneath."],
  ["octopus","章鱼","章魚","Octopus","橘红色的腕足贴着岩壁展开。靠近一点，它就往缝里缩。","橘紅色的腕足貼着岩壁展開。靠近一點，牠就往縫裏縮。","Orange arms spread over the rock, then fold into a crevice as you approach."],
  ["eel","海鳝","海鱔","Moray eel","黄绿色的头从礁洞里探出来，等你游近又缩了进去。","黃綠色的頭從礁洞裏探出來，等你游近又縮了進去。","A green head peeks out of a hole and slips back as you pass."],
  ["lobster","大龙虾","大龍蝦","Lobster","两根细长的触角先探出船板，后面才是红褐色的硬壳。","兩根細長的觸角先探出船板，後面才是紅褐色的硬殼。","Two long feelers appear over the planks before the rust-red shell."],
  ["lantern","灯笼鱼","燈籠魚","Lanternfish","腹侧亮着一排小灯。当整群鱼迎面逃来，留意它们身后的水。","腹側亮着一排小燈。當整群魚迎面逃來，留意牠們身後的水。","Look for a row of lights along the belly. When the whole school flees towards you, watch the water behind it."],
  ["ribbon","皇带鱼","皇帶魚","Oarfish","一条银带从蓝光里探出头，红色背鳍一路起伏到尾尖。","一條銀帶從藍光裏探出頭，紅色背鰭一路起伏到尾尖。","A red fin ripples along a silver ribbon, all the way to the tail."],
  ["squid","玻璃鱿鱼","玻璃魷魚","Glass squid","透过淡蓝色的身体能看见一抹红。腕足一收，身体就向前蹿。","透過淡藍色的身體能看見一抹紅。腕足一收，身體就向前竄。","A dash of red shows through a pale blue body. Watch the arms tuck in before a burst of speed."],
  ["comb","栉水母","櫛水母","Comb jelly","彩光沿着透明的身体流动，下面垂着两根长丝。它只供观察。","彩光沿着透明的身體流動，下面垂着兩根長絲。牠只供觀察。","Rainbow stripes run down a clear body with two trailing threads. This one gives no points."],
  ["angler","深海鮟鱇","深海鮟鱇","Anglerfish","远看是一点晃动的冷光。顺着那根弯杆往下看，是一排尖牙。","遠看是一點晃動的冷光。順着那根彎桿往下看，是一排尖牙。","Follow the swaying light down its curved stalk to a mouth full of teeth."],
  ["crab","深海白蟹","深海白蟹","White vent crab","烟囱和鲸骨旁的小白点。靠近看，能看见两只大钳子。","煙囪和鯨骨旁的小白點。靠近看，能看見兩隻大鉗子。","A white speck beside a vent or a rib bone turns out to have two large claws."],
  ["isopod","巨型等足虫","巨型等足蟲","Giant isopod","从骨头后面爬出来，背甲一节叠着一节，底下藏着七对脚。","從骨頭後面爬出來，背甲一節疊着一節，底下藏着七對腳。","Overlapping plates slide out from behind the bones. Count the seven pairs of legs."],
  ["hagfish","盲鳗","盲鰻","Hagfish","粉灰色的身体弯成波浪。嘴边有几根短须。","粉灰色的身體彎成波浪。嘴邊有幾根短鬚。","A pink-grey wave threads through the bones. Short feelers surround the mouth."],
  ["vampire","吸血乌贼","吸血烏賊","Vampire squid","腕足之间连着一层暗红色薄膜，张开时像一把小伞。","腕足之間連着一層暗紅色薄膜，張開時像一把小傘。","A dark red web stretches between the arms and opens like an umbrella."],
  ["star","海星","海星","Sea star","五条腕上各排着一列浅色的小圆点。","五條腕上各排着一列淺色的小圓點。","A row of pale beads follows each of the five arms.","1"],
  ["anemone","海葵","海葵","Sea anemone","触手尖泛着淡黄的光。小丑鱼常从这片粉色里探出头。","觸手尖泛着淡黃的光。小丑魚常從這片粉色裏探出頭。","Pale yellow tips crown the pink tentacles. Watch for a clownfish peeking through.","1234"],
  ["eelgrass","大叶藻","大葉藻","Eelgrass","窄长的叶片从沙里成簇长出来。叶尖最先随水流弯下去。","窄長的葉片從沙裏成簇長出來。葉尖最先隨水流彎下去。","Long blades grow in tufts on the sand. Their tips bend first as the current passes.","12"],
  ["kelp","巨藻","巨藻","Kelp","从沙地长到头顶，水流把一片片叶子推向同一边。","從沙地長到頭頂，水流把一片片葉子推向同一邊。","Long blades form a roof overhead. Watch the current sweep them to one side.","12"],
  ["sponge","管状海绵","管狀海綿","Tube sponge","一簇紫色小管子。转到斜上方就能看到管口。","一簇紫色小管子。轉到斜上方就能看到管口。","Tilt this purple cluster to see the openings at the tops of the tubes.","1234"],
  ["stag","鹿角珊瑚","鹿角珊瑚","Staghorn coral","枝尖向上分叉，一层层长出细小的鹿角。","枝尖向上分叉，一層層長出細小的鹿角。","Look at the tips, where each branch forks into smaller antlers.","1234"],
  ["plate","桌面珊瑚","桌面珊瑚","Table coral","侧面看像叠起来的圆盘，上面铺满细小的突起。","側面看像疊起來的圓盤，上面鋪滿細小的突起。","From the side, the broad shelves look like a stack of plates.","1234"],
  ["clam","砗磲","硨磲","Giant clam","起伏的壳边露出一道亮蓝色的波纹。","起伏的殼邊露出一道亮藍色的波紋。","A bright blue ripple follows the folds of the shell.","3"],
  ["brain","脑珊瑚","腦珊瑚","Brain coral","顺着圆顶上的黄绿色条纹，找找哪一条能通到另一头。","順着圓頂上的黃綠色條紋，找找哪一條能通到另一頭。","Trace a winding yellow ridge from one side of the dome to the other.","3"],
  ["fan","海扇","海扇","Sea fan","迎着水流张开红色的扇面，侧过来却薄得几乎看不见。","迎着水流張開紅色的扇面，側過來卻薄得幾乎看不見。","A broad red fan faces the current. Turn it sideways and it almost disappears.","34"],
  ["barnacle","藤壶","藤壺","Barnacles","船锚和舷窗上有一圈圈米白色的硬壳，顶端留着小孔。","船錨和舷窗上有一圈圈米白色的硬殼，頂端留着小孔。","Tiny ivory cones cling to the anchor and portholes. Each has a hole at the top.","5"],
  ["quill","蓝光海笔","藍光海筆","Blue sea pen","蓝火花园里的光羽，最亮的点都挂在枝梢。","藍火花園裏的光羽，最亮的點都掛在枝梢。","A glowing feather in the Bluefire garden. The tips shine brightest.","6"],
  ["bell","蓝火钟","藍火鐘","Bluefire bell","岩壁之间悬着些蓝色小钟。钟口朝下，细丝随水流摆动。","岩壁之間懸着些藍色小鐘。鐘口朝下，細絲隨水流擺動。","Tiny blue bells hang between the cliffs. Look for fine threads trailing below each rim.","6"],
  ["worms","巨型管虫","巨型管蟲","Giant tubeworms","热泉旁的白管里伸出红色羽冠。地面一震，羽冠就缩回去。","熱泉旁的白管裏伸出紅色羽冠。地面一震，羽冠就縮回去。","Red plumes rise from pale tubes beside the vents and duck inside when the rock shakes.","7"],
  ["polyps","红顶珊瑚虫","紅頂珊瑚蟲","Red-tipped polyps","空心的眼窝和断肋边缘，冒出了一圈圈细小的红触手。","空心的眼窩和斷肋邊緣，冒出了一圈圈細小的紅觸手。","Rings of tiny red tentacles fringe the empty sockets and broken ribs.","8"],
  ["boneworms","食骨蠕虫","食骨蠕蟲","Bone worms","骨节间的暗红色羽毛挤成一小丛，根部藏在骨缝里。","骨節間的暗紅色羽毛擠成一小叢，根部藏在骨縫裏。","Clusters of crimson plumes mark the cracks between the bones.","8"],
  ["lanternweed","灯穗草","燈穗草","Lantern weed","海沟里一小片会发光的草。只有茎尖亮着蓝白色的光。","海溝裏一小片會發光的草。只有莖尖亮着藍白色的光。","A tiny patch of light in the trench. Only the tips of these stems glow.","9"],
  ["plankton","发光浮游生物","發光浮游生物","Luminous plankton","海沟底下亮着一片星光。游过去时，留意哪一块先暗了下来。","海溝底下亮着一片星光。游過去時，留意哪一塊先暗了下來。","A field of stars below the trench. As you swim over it, watch which patch goes dark first.","9"],
  ["veilfin","帷鳍","帷鰭","Veilfin","鲸骨间的远影，海沟里熄灭的微光。到永夜之眼，才看清它背上连成一线的光斑。","鯨骨間的遠影，海溝裏熄滅的微光。到永夜之眼，才看清牠背上連成一線的光斑。","A shadow crosses the bones. The lights in the trench go out. Only in the last stretch can you see the line of lights along its back.","89A"]
];
const localized=([zh,hant,en])=>({zh,'zh-Hant':hant,en});
const copies={
  life:['生物图鉴','生物圖鑑','Wildlife'],drift:['漂浮物','漂浮物','Drifters'],
  atlas:['深潜图鉴','深潛圖鑑','Dive guide'],all:['全部海域','全部海域','All waters'],
  habitat:['出没海域','出沒海域','Where to look'],pick:['选择生物','選擇生物','Choose a species'],
  back:['上一种','上一種','Previous species'],next:['下一种','下一種','Next species'],
  mystery:['未公开的记录','未公開的記錄','Sealed sighting'],
  reveal:['揭晓深渊记录','揭曉深淵記錄','Reveal the last sighting'],
  companion:['海龟伙伴','海龜夥伴','Your turtle'],reef:['海底观察','海底觀察','On the seabed'],
  wildlife:['海洋生物','海洋生物','Marine life'],fiction:['游戏原创','遊戲原創','Game original'],
  dive:['深潜记录','深潛記錄','Dive log'],mysteryNote:['这页藏着深海的秘密。','這頁藏着深海的秘密。','This page gives away a secret from the deep.']
};
export const fieldText=Object.fromEntries(Object.entries(copies).map(([k,v])=>[k,localized(v)]));
const allZones=schools.map((_,i)=>i);
const life=records.map(([id,zh,hant,en,cn,hk,us,zones])=>({
  id,name:localized([zh,hant,en]),note:localized([cn,hk,us]),
  zones:zones?[...zones].map(n=>parseInt(n,16)-1):allZones.filter(i=>schools[i].some(e=>e[1]===id)||banks[i].some(e=>e[1]===id)),
  group:id==='veilfin'||id==='lanternweed'||id==='bell'?'fiction':zones?'reef':'wildlife'
}));
const turtles=Object.values(TURTLES).map(t=>({id:t.id,name:t,note:t.description,zones:allZones,group:'companion'}));
export const FIELD_LIFE=Object.freeze([...life.slice(0,-1),...turtles,life.at(-1)]);
