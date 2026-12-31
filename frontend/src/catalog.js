import { additions, aliases, routine } from "./plantGuides";
import coverage from "./plantCoverage.json";

export const filters = {
  light:["Light","Full sun","Bright indirect","Lower light"],
  space:["Space","Indoors","Balcony","Garden"],
  water:["Water needs","Low","Moderate","Higher"],
  effort:["Care level","Easy","Regular","More involved"],
};

export function profile([type,id,name]) {
  const has = ids => ids.split(" ").includes(id);
  const indirect = type==="Indoor plants" || has("32 orchid cyclamen cactus");
  const sun = !indirect || has("jade dwarf");
  const dry = has("zz snake jade dwarf 32 aloe bougainvillea 44 18");
  const higher = has("3 34 10 8 fern gardenia areca jaba");
  const pilotName = ({36:"Pothos",jade:"Jade",aglaonema:"Aglaonema",marigold:"Marigold"})[id] || name;
  const manualName = id==="9" ? "Pepper, bell" : name;
  const pilot = coverage.pilot[pilotName];
  const manual = coverage.manual[manualName];
  return {
    light:has("zz snake aglaonema palm 34 36 heart") ? ["Lower light","Bright indirect"] : [sun?"Full sun":"Bright indirect"],
    space:has("0 2 3 38 10 shiuli") ? ["Garden"] : indirect || id==="aloe" ? ["Indoors","Balcony"] : ["Balcony","Garden"],
    water:[dry?"Low":higher?"Higher":"Moderate"],
    effort:[has("zz snake spider 36 23 jade dwarf aloe heart 32 marigold tulsi")?"Easy":
      has("0 38 8 gardenia orchid cyclamen tulip daffodil 44")?"More involved":"Regular"],
    pilot,manual,
  };
}

export function findGuide(candidate) {
  const norm = s => (s || "").trim().toLowerCase();
  const latin=norm(candidate?.scientific);
  return library.find(([,id,name,scientific])=>
    latin ? norm(scientific)===latin ||
      (scientific.endsWith(" spp.") && latin.startsWith(norm(scientific).split(" ")[0]+" ")) ||
      (id==="snake" && latin==="sansevieria trifasciata") ||
      (id==="areca" && latin==="dypsis lutescens") ||
      (id==="jaba" && latin==="hibiscus rosa-sinensis")
    : [name,...(aliases[id]||"").split(" · "),({36:"Pothos",jade:"Jade",marigold:"Marigold",aglaonema:"Aglaonema"})[id]]
      .some(s=>s && norm(s)===norm(candidate?.common))
  );
}

export function doctorNames(candidate) {
  const guide = findGuide(candidate);
  const local = (aliases[guide?.[1]] || "").split(" · ").filter(name => /[\u0980-\u09ff]/.test(name));
  const name = guide?.[2] || candidate.common || candidate.scientific;
  return { ...candidate, common: name, local: local.join(" · ") };
}

export function gardenDefaults(plant) {
  if (!plant) return {};
  const [type,id,name,latin,light,care]=plant;
  const [water,feed]=routine(id,type);
  const plantType = ["jade","dwarf","snake"].includes(id) ? "SUCCULENT" :
    ({Fruits:"FRUIT",Vegetables:"VEGETABLE","Flowering plants":"FLOWERING",Succulents:"SUCCULENT",Herbs:"HERB"})[type] || "OTHER";
  return {name,plantType,description:latin,currentStage:"VEGETATIVE",
    careInstructions:[light,care,water].join("\n"),fertilizerSchedule:feed};
}
export const library = [
  [
    "Fruits",
    "0",
    "Apple",
    "Malus domestica",
    "Cool winters",
    "Choose a variety suited to your winter temperatures. Check whether it needs a second variety for pollination.",
  ],
  [
    "Fruits",
    "1",
    "Strawberry",
    "Fragaria × ananassa",
    "Cool, mild weather",
    "Keep the crown just above the soil. Mulch under the berries and pick when red all over.",
  ],
  [
    "Fruits",
    "2",
    "Mango",
    "Mangifera indica",
    "Warm, frost-free climates",
    "Give the tree space and well-drained soil. Water young trees deeply during dry spells.",
  ],
  [
    "Fruits",
    "3",
    "Banana",
    "Musa spp.",
    "Warm, humid weather",
    "Choose a sheltered spot with rich soil. Mulch the roots and keep the soil moist through active growth.",
  ],
  [
    "Fruits",
    "5",
    "Orange",
    "Citrus × sinensis",
    "Mild winters",
    "Keep the root crown above the soil line. Water deeply and let the surface begin to dry between waterings.",
  ],
  [
    "Fruits",
    "10",
    "Watermelon",
    "Citrullus lanatus",
    "Hot summers",
    "Allow room for trailing vines. Keep moisture even as fruit develops and look for a creamy yellow ground spot at harvest.",
  ],
  [
    "Fruits",
    "38",
    "Pear",
    "Pyrus communis",
    "Cool winters",
    "Check local chilling requirements and choose a compatible pollinator. Train young branches while they are flexible.",
  ],
  [
    "Vegetables",
    "6",
    "Tomato",
    "Solanum lycopersicum",
    "Warm season",
    "Stake tall varieties early. Water at soil level and keep moisture consistent while fruit develops.",
  ],
  [
    "Vegetables",
    "7",
    "Carrot",
    "Daucus carota",
    "Cool season",
    "Sow directly into loose, stone-free soil. Keep the surface damp until germination and thin crowded seedlings.",
  ],
  [
    "Vegetables",
    "8",
    "Cauliflower",
    "Brassica oleracea var. botrytis",
    "Cool season",
    "Grow in fertile soil with steady moisture. Harvest the head while the florets are still tightly packed.",
  ],
  [
    "Vegetables",
    "9",
    "Bell pepper",
    "Capsicum annuum",
    "Warm season",
    "Wait for warm nights before transplanting. Support heavy branches and cut peppers from the plant with clean snips.",
  ],
  [
    "Vegetables",
    "12",
    "Potato",
    "Solanum tuberosum",
    "Mild weather",
    "Start with certified seed potatoes. Mound soil around emerging stems to keep developing tubers covered.",
  ],
  [
    "Vegetables",
    "28",
    "Onion",
    "Allium cepa",
    "Variety-dependent season",
    "Choose a variety matched to local day length. Plant shallowly and ease off watering as the tops fall over.",
  ],
  [
    "Indoor plants",
    "23",
    "Rubber plant",
    "Ficus elastica",
    "Bright indirect light",
    "Use an airy potting mix. Let the top few centimetres dry, then water thoroughly and drain the saucer.",
  ],
  [
    "Indoor plants",
    "33",
    "Monstera",
    "Monstera deliciosa",
    "Bright filtered light",
    "Give climbing stems a support and use a loose mix. Water once the top layer dries.",
  ],
  [
    "Indoor plants",
    "34",
    "Peace lily",
    "Spathiphyllum spp.",
    "Filtered light",
    "Keep the mix lightly moist. Check drainage if the leaves droop while the soil is still wet.",
  ],
  [
    "Indoor plants",
    "36",
    "Money plant (Golden pothos)",
    "Epipremnum aureum",
    "Indirect light",
    "Let the surface dry between waterings. Trim just above a node to encourage fuller growth.",
  ],
  [
    "Indoor plants",
    "17",
    "Ginseng ficus",
    "Ficus microcarpa",
    "Bright filtered light",
    "Keep away from cold drafts. Water the root ball when the surface starts to dry and allow it to drain.",
  ],
  [
    "Flowering plants",
    "21",
    "Rose",
    "Rosa spp.",
    "Mild to warm conditions",
    "Give stems space for airflow. Water the root zone and remove fallen leaves to limit black spot.",
  ],
  [
    "Flowering plants",
    "45",
    "Sunflower",
    "Helianthus annuus",
    "Warm season",
    "Sow directly after frost risk passes. Leave room for large roots and support tall varieties in windy places.",
  ],
  [
    "Flowering plants",
    "44",
    "Lavender",
    "Lavandula spp.",
    "Sunny, dry conditions",
    "Choose a free-draining bed. Let soil dry between waterings and trim green shoots after flowering.",
  ],
  [
    "Flowering plants",
    "18",
    "California poppy",
    "Eschscholzia californica",
    "Mild, sunny weather",
    "Sow directly in a well-drained spot. Avoid disturbing the taproot and water sparingly once established.",
  ],
  [
    "Succulents",
    "32",
    "Gasteria",
    "Gasteria spp.",
    "Bright filtered light",
    "Use a gritty potting mix and a drainage hole. Wait until the mix dries before watering again.",
  ],
  ...additions,
];
