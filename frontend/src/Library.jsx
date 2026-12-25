import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Search, Sun } from "lucide-react";
const library = [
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
    "Golden pothos",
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
];
export const categories = [
  "Indoor plants",
  "Fruits",
  "Vegetables",
  "Flowering plants",
  "Succulents",
];
export function Explore() {
  const [params, setParams] = useSearchParams(),
    [q, search] = useState("");
  const group = params.get("type") || params.get("q") || "All";
  const visible = library.filter(
    ([type, , name, latin, season, care]) =>
      (group === "All" || type === group) &&
      [name, latin, season, care, type]
        .join(" ")
        .toLowerCase()
        .includes(q.trim().toLowerCase()),
  );
  return (
    <>
      <small>Plant library</small>
      <h1>Explore plants</h1>
      <p>Find a plant for your space and see how to care for it.</p>
      <label className="findPlant">
        <Search />
        <input
          type="search"
          aria-label="Search plant library"
          placeholder="Search by name or growing conditions"
          value={q}
          onChange={(e) => search(e.target.value)}
        />
      </label>
      <div className="row choices">
        {["All", ...categories].map((type) => (
          <button
            key={type}
            aria-pressed={group === type}
            className={type === group ? "" : "outline"}
            onClick={() => setParams(type === "All" ? {} : { type })}
          >
            {type}
          </button>
        ))}
      </div>
      <p aria-live="polite">
        {visible.length
          ? visible.length + " " + (visible.length === 1 ? "plant" : "plants")
          : "No matches. Try another category or search term."}
      </p>
      <div className="library">
        {visible.map(([type, id, name, latin, season, care]) => (
          <article key={id}>
            <img src={"/plants/" + id + ".jpg"} loading="lazy" alt={name} />
            <small>{type}</small>
            <h3>{name}</h3>
            <em>{latin}</em>
            <h4>
              <Sun /> {season}
            </h4>
            <p>{care}</p>
          </article>
        ))}
      </div>
    </>
  );
}
