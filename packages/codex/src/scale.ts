// Display estimates in metres, from the ground to the top of the illustrated pose.
// These are art direction, independent of the creature's tactical size or reach.
export const characterHeights = {
  human: 1.8, dwarf: 1.37, elf: 1.65, halfling: 0.91, dragonborn: 1.98,
  gnome: 1.07, "half-elf": 1.7, "half-orc": 1.9, tiefling: 1.75,
} as const;

export type ReferenceRace = keyof typeof characterHeights;
const estimates = new Map<string, number>();
const group = (metres: number, ids: string) => {
  for (const id of ids.split(" ")) estimates.set(id, metres);
};

group(0.03, "spider");
group(0.05, "scorpion");
group(0.07, "frog");
group(0.08, "crab");
group(0.1, "sea-horse lizard");
group(0.12, "rat");
group(0.14, "weasel");
group(0.15, "quipper");
group(0.18, "bat vampire-bat");
group(0.2, "poisonous-snake");
group(0.24, "will-o-wisp");
group(0.28, "flying-snake");
group(0.3, "cat raven");
group(0.32, "badger stirge");
group(0.35, "owl");
group(0.4, "hawk");
group(0.42, "giant-centipede");
group(0.45, "giant-rat giant-rat-diseased wererat-rat");
group(0.5, "sprite homunculus octopus giant-fire-beetle giant-poisonous-snake gray-ooze");
group(0.55, "jackal pseudodragon giant-crab");
group(0.6, "quasit imp giant-wolf-spider swarm-of-beetles swarm-of-poisonous-snakes swarm-of-centipedes swarm-of-insects swarm-of-spiders");
group(0.65, "blood-hawk giant-weasel giant-frog swarm-of-rats");
group(0.7, "eagle giant-badger reef-shark swarm-of-quippers");
group(0.75, "mastiff cockatrice");
group(0.8, "baboon dust-mephit magma-mephit steam-mephit ice-mephit darkmantle rust-monster");
group(0.85, "panther giant-wasp");
group(0.9, "wolf werewolf-wolf blink-dog hyena goat boar wereboar-boar vulture");
group(0.95, "awakened-shrub magmin kobold giant-lizard");
group(1, "giant-scorpion crocodile basilisk constrictor-snake");
group(1.05, "deep-gnome-svirfneblin flying-sword");
group(1.1, "dretch giant-spider phase-spider goblin death-dog hell-hound");
group(1.15, "mimic giant-toad");
group(1.2, "tiger weretiger-tiger lion giant-sea-horse giant-bat lemure gibbering-mouther");
group(1.3, "black-bear hunter-shark shrieker violet-fungus swarm-of-bats swarm-of-ravens swarm-of-wasps");
group(1.35, "duergar azer");
group(1.4, "pony dire-wolf winter-wolf worg giant-hyena giant-octopus saber-toothed-tiger");
group(1.5, "ape deer grick black-pudding ochre-jelly ghoul");
group(1.55, "brown-bear werebear-bear");
group(1.6, "ghast drow shadow grimlock");
group(1.65, "dryad giant-goat giant-boar green-hag giant-vulture");
group(1.7, "mule merfolk wererat-human cultist commoner noble scout spy");
group(1.75, "acolyte assassin bandit doppelganger druid mage priest skeleton wereboar-human weretiger-human werewolf-human zombie");
group(1.8, "knight guard archmage animated-armor cult-fanatic ghost lich sahuagin satyr specter vampire-vampire vampire-spawn veteran wererat-hybrid wight tribal-warrior harpy succubus-incubus");
group(1.85, "hobgoblin mummy rakshasa thug lizardfolk mummy-lord night-hag sea-hag");
group(1.9, "orc gladiator berserker bandit-captain werebear-human medusa wereboar-hybrid");
group(2, "barbed-devil bearded-devil couatl ettercap chain-devil gargoyle invisible-stalker wraith vampire-mist xorn half-red-dragon-veteran werewolf-hybrid");
group(2.1, "riding-horse polar-bear rhinoceros weretiger-hybrid deva");
group(2.2, "bugbear gnoll warhorse warhorse-skeleton elk erinyes axe-beak");
group(2.3, "draft-horse camel werebear-hybrid");
group(2.4, "owlbear minotaur minotaur-skeleton flesh-golem hippogriff nightmare pegasus giant-owl unicorn");
group(2.5, "aboleth ankheg chuul giant-eagle cloaker gorgon guardian-naga lamia spirit-naga rug-of-smothering centaur");
group(2.6, "bulette griffon ogre ogre-zombie oni merrow roper salamander vrock");
group(2.7, "androsphinx gynosphinx chimera hezrou manticore otyugh planetar");
group(2.8, "bone-devil clay-golem drider djinni efreeti marilith shield-guardian stone-golem shambling-mound troll");
group(3, "air-elemental earth-elemental fire-elemental water-elemental ettin glabrezu gelatinous-cube horned-devil ice-devil iron-golem nalfeshnee pit-fiend solar giant-crocodile giant-constrictor-snake giant-shark killer-whale");
group(3.2, "plesiosaurus wyvern");
group(3.5, "elephant behir triceratops");
group(4, "giant-ape giant-elk mammoth tyrannosaurus-rex");
group(4.5, "balor hydra remorhaz");
group(5, "hill-giant");
group(5.5, "fire-giant stone-giant");
group(6.4, "frost-giant");
group(7.3, "cloud-giant");
group(7.9, "storm-giant");
group(8, "awakened-tree treant dragon-turtle");
group(10, "roc");
group(12, "kraken purple-worm");
group(15, "tarrasque");
for (const colour of ["black", "blue", "brass", "bronze", "copper", "gold", "green", "red", "silver", "white"]) {
  const dragon = colour + "-dragon";
  estimates.set(dragon + "-wyrmling", 1.1);
  estimates.set("young-" + dragon, 3.2);
  estimates.set("adult-" + dragon, 6);
  estimates.set("ancient-" + dragon, 12);
}

const objects = new Map<string, number>([["longsword", 1.15], ["shield", 0.85], ["lantern-hooded", 0.32], ["potion-of-healing", 0.15]] as const);

export function estimatedHeight(chapter: string, id: string) {
  if (chapter === "bestiary") return estimates.get(id);
  if (chapter === "armory") return objects.get(id);
  return undefined;
}

// Use one linear scale for both figures and the ruler, including on narrow screens.
export function measurePlate(width: number, height: number, a: number, b: number, aspectA: number, aspectB: number) {
  const tallest = Math.max(a, b);
  const gap = Math.min(56, width * 0.075);
  const px = Math.max(0, Math.min((width - gap) / (a * aspectA + b * aspectB), height / tallest));
  const step = [0.1, 0.2, 0.25, 0.5, 1, 2, 5, 10, 20, 50].find(n => n * px >= 42) ?? 50;
  const ticks = Array.from({ length: Math.floor(tallest / step + 1e-7) }, (_, i) => (i + 1) * step);
  return { gap, px, ticks };
}
