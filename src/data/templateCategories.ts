// The category each well-known meme template is filed under, chosen by hand, so Home, Explore and the
// editor's Templates sheet put every template in the same place. Templates are matched by name, so the
// same meme from the built-in list, the catalog or Imgflip lands in one category. Our own content
// carries its category on the template itself (social cards, meme formats, Bollywood, the animal
// photos); a template these lists don't know (memegen's older image macros) counts as a classic.
// The catalog's rows follow these lists too (supabase/migrations/20261209180000_recategorise_templates.sql).

export type MemeCategory = 'reaction' | 'comparison' | 'work' | 'relatable' | 'animals' | 'classic';

// In the order the screens list them.
export const MEME_CATEGORIES: MemeCategory[] = ['reaction', 'comparison', 'work', 'relatable', 'animals', 'classic'];

// Where a template no list names goes.
export const FALLBACK_CATEGORY: MemeCategory = 'classic';

// A name to tell the same meme apart from small differences, as `templateKey` in memeTemplateSources.
export const nameKey = (name: string): string => name.toLowerCase().replace(/^the\s+/, '').replace(/[^a-z0-9]+/g, '');

// What each category holds: reactions are a face or moment that answers something; comparison sets two
// or more things side by side; work is office, job and school; relatable is everyday life, family and
// friends; animals are pictures of animals; classic is the rest of the famous story formats and macros.
export const FILED: Record<MemeCategory, string[]> = {
  reaction: [
    'Disaster Girl', 'Sad Pablo Escobar', 'Waiting Skeleton', 'Hide the Pain Harold', 'Roll Safe Think About It',
    'Surprised Pikachu', 'Megamind peeking', 'Megamind no bitches', 'Monkey Puppet', 'Mocking Spongebob',
    'Squidward window', 'Absolute Cinema', 'Imagination Spongebob', 'Sleeping Shaq', 'Inhaling Seagull',
    'Pawn Stars Best I Can Do', 'where monkey', 'Anime Girl Hiding from Terminator', 'Grandma Finds The Internet',
    'Here it comes', 'c\'mon do something', 'Look At Me', 'I\'m The Captain Now',
    'whe i\'m in a competition and my opponent is', 'But That\'s None Of My Business',
    'You know, I\'m something of a scientist myself', 'A second plane has just hit', 'George Bush 9/11',
    'Futurama Fry', 'Charlie Conspiracy (Always Sunny in Philidelphia)', 'Laughing Leo', 'Leonardo Dicaprio Cheers',
    'Whisper and Goosebumps', 'This Is Where I\'d Put My Trophy If I Had One', 'Evil Kermit', 'Am I a Joke to You?',
    'And I Took That Personally', 'Blinking Guy', 'Calculating', 'Captain Picard Facepalm', 'Confused Little Girl',
    'Crying Dab', 'Dean Norris Reaction', 'Disappointed Man', 'Eddie Murphy Thinking', 'El Risitas Laughing',
    'Giga Chad', 'Guy Stopping', 'Happy Shock', 'Joey From Friends', 'Khaby Lame Shrug', 'Marie Kondo Spark Joy',
    'Mind Blown', 'Mr. McMahon Reaction', 'Neck Vein Guy', 'Peter Parker Cry', 'So You\'re Telling Me',
    'Surprised Joey', 'Sweating Bullets', 'Ta-da Will Smith', 'Unsee Eye Drops', 'Volume Up Crying Guy',
    'Here We Go Again', 'Here\'s Johnny', 'Here\'s Johnny (Axe)', 'Mr. Bean Waiting', 'Disappearing',
    'Evil Toddler', 'Homer Bush', 'Gordon Ramsay Idiot Sandwich', 'I Know That Feel, Bro',
    'I\'m About to End This Man\'s Whole Career', 'I\'m Tired of Pretending It\'s Not',
    'Jack Sparrow You Have Heard of Me', 'Shut Up and Take My Money', 'So You Have Chosen Death', 'Perfection',
    'Snape', 'You Can\'t Defeat Me', 'You Wouldn\'t Get It', 'Blank Cereal Guy', 'Charlie Day',
    'Finally a Worthy Opponent', 'Finally, a Concept', 'I Fear No Man', 'No, No, He\'s Got a Point',
    'See? Nobody Cares', 'Turn Up the Volume', 'Am I the Only One Around Here', 'Because Race Car',
    'Fernanfloo Dresses Up', 'Spongebob About to Do Something', 'Sleeping Donald Duck', 'Pizza While the Room Burns',
    'Barney Stinson Win', 'Frustrated Boromir', 'Hoodie on Stage', 'Bronze Medal', 'Gymnast with Her Medal',
  ],
  comparison: [
    'Drake Hotline Bling', 'Drake Approving', 'Drake Blank', 'Two Buttons', 'Distracted Boyfriend',
    'Left Exit 12 Off Ramp', 'Buff Doge vs. Cheems', 'Expanding Brain', 'Bell Curve', 'They\'re The Same Picture',
    'Panik Kalm Panik', 'No - Yes', 'Two Paths', 'Trade Offer', 'VS / Comparison (Split Screen)', 'Spider Man Triple',
    'spiderman pointing at spiderman', 'Epic Handshake', 'Tuxedo Winnie The Pooh', 'Gus Fring we are not the same',
    'Types of Headaches meme', 'Two guys on a bus', 'Three-headed Dragon', 'Domino Effect', 'Big Book Small Book',
    'Big Dog Small Dog', 'Cat and Tiger Water Reflection', 'Crying Guy / Laughing Guy', 'Crying Wojak vs Chad',
    'Galaxy Brain (3 Brains)', 'Horse Drawing', 'Kanye Smile Then Sad', 'Olympic Shooters', 'Red Pill Blue Pill',
    'Reverse Kalm Panik', 'Skipping Steps', 'The Loudest Sounds on Earth', 'This Is Brilliant, but I Like This',
    'Geordi Yes / No', 'Jason Momoa and Henry Cavill', 'The Cooler Daniel', 'Swerving Car',
    'Missing Piece of the Puzzle', 'For Christmas I Want a Dragon', 'Naruto Handshake',
  ],
  work: [
    'Boardroom Meeting Suggestion', 'You Guys are Getting Paid', '0 days without (Lenny, Simpsons)', 'This Is Fine',
    'Angela Scared Dwight', 'Computer Guy Facepalm', 'Developer Things', 'Jim Halpert Explains',
    'Michael Scott Facepalm', 'Michael Scott Office Stay Calm', 'Old Man at the Computer', 'Presidential Alert',
    'Press Conference', 'Teacher\'s Copy', 'The Office Handshake', 'It Ain\'t Much, but It\'s Honest Work',
    'Lisa Simpson\'s Presentation', 'Mr. Bean Copying', 'Note Passing', 'Wolf of Wall Street',
  ],
  relatable: [
    'I Bet He\'s Thinking About Other Women', 'Friendship ended', 'All My Homies Hate', 'They don\'t know',
    'Couple in Bed', 'Crying Boy on a Bench', 'Hiding Behind a Mask', 'Life Is Good, but It Can Be Better',
    'Me Explaining to My Mom', 'First World Problems', 'Hard to Swallow Pills',
    'Mother Ignoring Kid Drowning In A Pool', 'Drowning Kid Skeleton', 'High Five Drown',
  ],
  animals: [
    'Doge Classic', 'Crying Cat', 'Doge', 'Doge Bonk', 'Grumpy Cat Table', 'Happy Squirrel',
    'Jehovah\'s Witness Squirrel', 'Kong, Godzilla and Doge', 'Loading Cat', 'Scared Cat', 'Screaming Bird',
    'Sniper Cat',
  ],
  classic: [
    'Demotivational Poster', 'Bernie I Am Once Again Asking For Your Support', 'Bernie Sanders Once Again Asking',
    'UNO Draw 25 Cards', 'Always Has Been', 'Anakin Padme 4 Panel', 'Gru\'s Plan', 'Running Away Balloon',
    'Marked Safe From', 'Y\'all Got Any More Of That', 'Ancient Aliens', 'Batman Slapping Robin', 'X, X Everywhere',
    'One Does Not Simply', 'Bike Fall', 'Is This A Pigeon', 'is this butterfly', 'Oprah You Get A',
    'Clown Applying Makeup', 'Soldier protecting sleeping child', 'Flex Tape', 'A train hitting a school bus',
    'AJ Styles & Undertaker', 'Grant Gustin over grave', 'Scooby doo mask reveal', 'Change My Mind',
    'Woman Yelling At Cat', 'Bad Luck Brian', 'Grim Reaper Knocking Door', 'Who Killed Hannibal',
    'say the line bart! simpsons', 'The Scroll Of Truth', 'Bugs bunny communist', 'Star Wars Yoda',
    'Blank Nut Button', '20 Minute Adventure', 'Aeroplane Reversing', 'American Chopper Argument',
    'Captain America Elevator', 'Change the World for the Better… Right?', 'Church Gun', 'Eminem Godzilla',
    'Everywhere I Go I See His Face', 'First Time', 'Fun Exit Sign', 'Ghost Knocking on the Door', 'Girl Running',
    'Gru\'s Plan (5 Panels)', 'Guy Holding Cardboard Sign', 'Guy Pouring Olive Oil on Salad', 'Guy Recording a Fight',
    'He Is a Hero', 'Hiding From Serial Killer', 'I See No God Up Here Other Than Me',
    'If Those Kids Could Read They\'d Be Upset', 'It\'s Simple, We Kill the Batman', 'Jack Sparrow Being Chased',
    'Johnny Tran', 'Kid and the Map', 'Knights of the Round Table', 'Mirror of Erised', 'Moe Throws Barney',
    'My Heart', 'Obama Giving Obama Award', 'Onion Won\'t Make Me Cry', 'Pennywise in Sewer', 'Perfectly Balanced',
    'Plate Toss', 'Police Chasing Guy', 'Problems Stress Pain', 'Protected Kevin Hart', 'Runners',
    'Skeletor Disturbing Facts', 'So Anyways, I Started Blasting', 'Soda Fountain', 'Success Kid',
    'The Future World If', 'The Rock Driving', 'They Had Us in the First Half', 'We\'re the Millers',
    'What Do We Want?', 'Will Smith Slapping Chris Rock', 'Anime Boy Running',
    'Solo Leveling Statue Worship',
  ],
};

const BY_KEY = new Map<string, MemeCategory>(
  MEME_CATEGORIES.flatMap((category) => FILED[category].map((name) => [nameKey(name), category] as [string, MemeCategory]))
);

// The category a meme template's name is filed under, if any.
export const categoryForName = (name: string | undefined): MemeCategory | undefined => (name ? BY_KEY.get(nameKey(name)) : undefined);
