// An item's story. Each card hangs together: the backstory explains the power and the curse, and the stats are what those two do.
// title names the item after its power or curse ({} is what the item is). curse "" = not cursed.
// fx and glow: how Blockitem shows the power (effect names from blockitem-data.js, space separated)
const card = (title, backstory, power, affects, stats, curse, fx = "", glow) => ({title, backstory, power, affects, stats, curse, fx, glow});
const WIELDER = "The wielder", TARGET = "A target of your choice", BOTH = "The wielder and a chosen target", NEARBY = "Everyone nearby";
export const CARDS = [
  card("Widow's {}", "A cook used it on the lord who took her son.", "It always finds the gap in armour.", TARGET, "+2 to hit, ignores armour; -2 Constitution", "You cannot eat anything someone else prepared.", "shadow", "#8a2a3a"),
  card("{} of the Drowned Bell", "Forged from the bell of a town that drowned.", "You can breathe under water.", WIELDER, "Swim speed 30; -10 speed on dry land", "Every night you wake standing in the nearest water.", "water", "#4aa8d8"),
  card("Abdicated King's {}", "The last king carried it the day he abdicated.", "People obey your first request of the day.", TARGET, "+4 Charisma; -4 to saves against requests", "You can no longer refuse anyone who asks you politely.", "glow", "#c9a2ff"),
  card("Gravedigger's {}", "A gravedigger made it so the dead would stop asking for things.", "The dead cannot touch you.", WIELDER, "+3 AC against undead; -2 Wisdom", "The dead still talk to you, and they are angry now.", "runes", "#9dffb0"),
  card("Sisterbond {}", "Two sisters shared it until one sold the other.", "You always know where your closest friend is.", BOTH, "+3 to tracking them; damage you take, they take too", "Whatever wounds you also wounds the person you love most.", "runes", "#ff7ab0"),
  card("Thief's Prayer {}", "A thief prayed over it for one job that never went wrong.", "Locks open if you hold your breath.", WIELDER, "+5 to sleight of hand; -5 to keeping hold of your own things", "Something of yours goes missing every dawn.", "shadow", "#6a6a9a"),
  card("Unmerciful {}", "Quenched in the blood of a surrendering man.", "It deals terrible harm to anyone who is afraid of you.", TARGET, "+1d8 damage to the frightened; -3 Charisma", "You cannot set it down until it has drawn blood.", "shadow", "#c0202a"),
  card("Last Breath {}", "A dying healer poured their last breath into it.", "Once a day it closes any wound you touch with it.", TARGET, "Heals 3d8 once a day", "", "sparkle glow", "#7dff9a"),
  card("Truthwarm {}", "A child made it for a father who never came home.", "It grows warm when someone is lying to you.", WIELDER, "+3 to insight", "", "glow", "#ff9a3a"),
  card("Eavesdropper's {}", "A court wizard built it to spy on the queen.", "You hear any conversation where your name is spoken.", WIELDER, "+4 to perception; no full rest", "The voices do not stop when you put it down.", "runes", "#a45cff"),
  card("Starfall {}", "It fell with a star into a shepherd's field.", "It lights your way and nobody else's.", WIELDER, "Darkvision 60", "", "glow sparkle", "#fff2b0"),
  card("Miser's {}", "Taken from a miser's hand three days after their burial.", "You can smell gold through stone.", WIELDER, "+5 to searching for treasure; -5 to giving anything up", "You cannot spend money, only hoard it.", "sparkle", "#ffd23f"),
  card("No-Retreat {}", "A general had it made so their army would never run.", "You and everyone beside you cannot be frightened.", NEARBY, "Immune to fear; cannot disengage", "You cannot retreat, even when you know you should.", "glow", "#ff5a3a"),
  card("Forgotten {}", "A fisher's widow knotted their grief into it.", "You can walk unseen in fog or rain.", WIELDER, "+5 to stealth in bad weather; -5 to persuasion", "People forget your face, and in time your name.", "shadow", "#aab8c8"),
  card("False Saint's {}", "Carved for a saint who turned out to be a fraud.", "Anyone who sees it believes you are holy.", NEARBY, "+3 to persuasion; 1d6 harm on holy ground", "Real holy ground burns you.", "glow", "#ffe27a"),
  card("Unerring {}", "A hunter swore on it never to miss again.", "What you aim at, you hit.", TARGET, "+4 to hit; -2 Wisdom", "If you go a week without a kill, you choose a person.", "sparkle", "#d8f0ff"),
  card("Midwife's {}", "A midwife's gift, passed down nine generations.", "You cannot be poisoned or made sick.", WIELDER, "Immune to poison and disease", "", "sparkle", "#b8ffd0"),
  card("Ashen {}", "It was the only thing left standing after the fire.", "Flame will not touch you.", WIELDER, "Fire immunity; -2 to cold saves", "You are never warm again.", "flame", "#ff7a1a"),
  card("Cinderbrand {}", "A smith quenched it in their own burning forge.", "It bursts into flame and sets what it strikes alight.", TARGET, "+1d6 fire damage; -2 to stealth", "You cannot put out any fire you start.", "flame", "#ff7a1a"),
  card("Winterbite {}", "It lay in a glacier beside the last one who carried it.", "It freezes whatever it strikes.", TARGET, "+1d6 cold damage; the target moves at half speed", "Your breath fogs, even in summer.", "frost", "#9ad8ff"),
  card("Stormcaller's {}", "A sailor raised it at the sky and the sky answered.", "Lightning leaps from it to your target.", TARGET, "+1d8 lightning damage; -2 to stealth", "Storms follow you wherever you sleep.", "lightning", "#8ac8ff"),
  card("Viper's {}", "An assassin fed it venom every night for a year.", "Its wounds fill with venom.", TARGET, "+1d6 poison damage; -2 Charisma", "Animals will not come near you.", "poison", "#7dff3a"),
  card("Nightfall {}", "Forged during an eclipse that lasted too long.", "It drinks the light around you.", NEARBY, "Darkness in 15 feet; -2 to perception", "Candles go out when you enter.", "shadow", "#5a2a8a"),
];
const DRINKER = "The drinker";
export const POTION_CARDS = [
  card("Mourner's {}", "Brewed by a widow who wanted one more night with their husband.", "The drinker sees the one they miss most.", DRINKER, "Advantage on saves for an hour; -2 Wisdom after", "The dead one does not leave when it wears off."),
  card("Borrowed Years {}", "The court physician kept the old king alive with it.", "Wounds close and years fall away.", DRINKER, "Heals fully; someone you love ages ten years", "The years go to someone who loves you."),
  card("Barkskin {}", "An apprentice mixed it from whatever was left on the shelf.", "Your skin turns as hard as bark.", DRINKER, "+4 AC, -10 speed", "A patch of bark never goes back."),
  card("Vigil {}", "Monks ferment it once in a generation.", "You need no sleep or food for a week.", DRINKER, "No rest needed for seven days", ""),
  card("Believer's {}", "A con artist filled it with river water and prayed nobody would check.", "It does whatever the drinker truly believes it will.", DRINKER, "Whatever you expect, doubled or reversed", "Doubt for a moment and the opposite happens."),
  card("Weeping {}", "Distilled from the tears of someone who could not stop crying.", "You can feel what anyone nearby feels.", DRINKER, "+5 to insight, -2 to saves against fear", "You keep one of their sorrows each time."),
  card("Goatherd's {}", "A smuggler's cure that was never tested on anything bigger than a goat.", "No poison or disease can hold you.", DRINKER, "+4 to saves against poison", ""),
  card("Vanishing {}", "The last thing an alchemist made before their house vanished.", "For one minute, you are not anywhere at all.", DRINKER, "Untouchable for one minute; lose one memory", "Each time, you come back with something missing."),
];
