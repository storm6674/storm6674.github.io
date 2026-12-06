const DEFAULTS = {
  daily: [
    {name:"Nemi Forest", url:"https://www.reddit.com/r/NemiForest/new/"},
    {name:"Sinkholes"},
    {name:"Runesphere"},
    {name:"Invention Machine"},
    {name:"Archaeology Research"},
    {name:"Goebie Bands"},
    {name:"Menaphos Obelisk / Scarabs"},
    {name:"Big Chinchompa"},
    {name:"Fixate Charges"},
    {name:"Arc Contracts"},
    {name:"Rapid Growth"},
    {name:"Book of Char"},
    {name:"Bak Bolts"},
    {name:"Ports"},
    {name:"Player Owned Farm"},
    {name:"Herb Run"},
    {name:"Invention Shop Run", wiki:""}
  ],
  weekly: [
    {name:"Reaper Tasks"},
    {name:"Thalmund’s Wares"},
    {name:"Help Meg"},
    {name:"Tears of Guthix"},
    {name:"Herby Werby"},
    {name:"Penguin Hide and Seek", url:"https://world60pengs.com/"},
    {name:"Agoroth"},
    {name:"Miscellania"},
    {name:"Fort BXP", wiki:""},
    {name:"Soul Supplies"},
    {name:"Broad Arrowheads"},
    {name:"Rune Shop Run"},
    {name:"Circus"},
    {name:"Advance Time"},
    {name:"Dream Of Iaia"},
    {name:"Crystal Tree Blossom"},
    {name:"Oo'glog Food Shop"},
    {name:"Herblore Shop run", note:"Vials of Water + Herblore Secondaries"},
    {name:"Bloodweed Seed Shop run", note:"Make sure to skull before going to Wildy Bandit Camp"}
  ],
  monthly: [
    {name:"Giant Oyster"},
    {name:"God Statues"},
    {name:"Troll Invasion"},
    {name:"Effigy Incubator"},
    {name:"Water Filtration", note:"Check twice"}
  ]
};
// Reset times are UTC. Weekly resets Wednesday 00:00 UTC, monthly on the 1st.
const WEEKLY_RESET_DAY = 3; // 0=Sun … 3=Wed
const WARN_MS = {daily:2*36e5, weekly:24*36e5, monthly:48*36e5};
const CYCLES = {
  daily:  {title:"Dailies",unit:"day",  last(n){return Date.UTC(n.getUTCFullYear(),n.getUTCMonth(),n.getUTCDate())}, next(l){return l+864e5},prev(l){return l-864e5}},
  weekly: {title:"Weeklies",unit:"week", last(n){const m=Date.UTC(n.getUTCFullYear(),n.getUTCMonth(),n.getUTCDate());return m-((n.getUTCDay()-WEEKLY_RESET_DAY+7)%7)*864e5}, next(l){return l+6048e5},prev(l){return l-6048e5}},
  monthly:{title:"Monthlies",unit:"month",last(n){return Date.UTC(n.getUTCFullYear(),n.getUTCMonth(),1)}, next(l){const d=new Date(l);return Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,1)},prev(l){const d=new Date(l);return Date.UTC(d.getUTCFullYear(),d.getUTCMonth()-1,1)}}
};

const DEFAULT_SUBS={
"God Statues":[["Taverley"],["Falador"],["Canifis"],["Yanille"],["Prifddinas"]],
"Broad Arrowheads":[["Taverley"],["Lumbridge"]],
"Herblore Shop run":[["Taverley"],["Prifddinas"],["Granny Rowan"]],
"Invention Shop Run":[
  ["Slayer Equipment","Enchanted gem pack, insulated boots"],
  ["Zaff’s Superior Spellcasting","Varrock: armour, staves, wands, orbs"],
  ["Betty’s Magic Emporium","Port Sarim: armour, staves, wands, orbs"],
  ["Lowe’s Archery Emporium","Varrock: armour, crossbows, bows"],
  ["Martin Thwait’s Lost and Found","Rogue’s Den: knives and claws"],
  ["White Knight Master Armoury","White Knights’ Castle: all items"],
  ["Ali Morrisane","After Ali the Trader: blackjacks"]
],
"Rune Shop Run":[["Mage Bank"],["Wizards’ Guild"],["Lunar Isle"],["Mage of Zamorak"],["Pest Control"],["Ali’s Discount Wares","After The Feud"]]};
