import { db } from '../../firebaseConfig';
import { collection, doc, setDoc, writeBatch } from 'firebase/firestore';
import { User, KaraokeVideo, LyricLine, Scene } from '../../types';

// Sample users
const users: User[] = [
    {
        id: 'user-1',
        username: 'melodymaven',
        displayName: 'Melody Maven',
        avatarUrl: null,
        bio: '🎤 Singing my heart out | Pop & R&B enthusiast',
        createdAt: Date.now() - 30 * 24 * 60 * 60 * 1000,
    },
    {
        id: 'user-2',
        username: 'rockstar_riley',
        displayName: 'Riley Rocks',
        avatarUrl: null,
        bio: '🎸 Classic rock forever | Guitar player by day, karaoke star by night',
        createdAt: Date.now() - 60 * 24 * 60 * 60 * 1000,
    },
    {
        id: 'user-3',
        username: 'soulful_sam',
        displayName: 'Soulful Sam',
        avatarUrl: null,
        bio: '✨ Jazz & Soul | Every song tells a story',
        createdAt: Date.now() - 15 * 24 * 60 * 60 * 1000,
    },
];

// Sample lyrics for demo videos
const sampleLyrics1: LyricLine[] = [
    { time: 0, text: "♪ Instrumental ♪" },
    { time: 5, text: "Feel the rhythm in your soul" },
    { time: 10, text: "Let the music take control" },
    { time: 15, text: "Dancing through the night" },
    { time: 20, text: "Everything feels so right" },
    { time: 25, text: "Singing out loud and free" },
    { time: 30, text: "This is where I want to be" },
];

const sampleLyrics2: LyricLine[] = [
    { time: 0, text: "♪ Guitar intro ♪" },
    { time: 4, text: "Standing on the edge of dreams" },
    { time: 8, text: "Nothing is quite what it seems" },
    { time: 12, text: "But I won't back down" },
    { time: 16, text: "I'll wear this crown" },
    { time: 20, text: "Rock and roll is here to stay" },
    { time: 24, text: "Let's light up the Milky Way" },
];

const sampleLyrics3: LyricLine[] = [
    { time: 0, text: "♪ Piano melody ♪" },
    { time: 6, text: "In the quiet of the night" },
    { time: 12, text: "Stars are shining oh so bright" },
    { time: 18, text: "I find peace within my heart" },
    { time: 24, text: "Music was there from the start" },
    { time: 30, text: "A soulful journey begins" },
];

// Generate completed scenes for demo
const generateDemoScenes = (count: number, style: string): Scene[] => {
    const descriptions = [
        "Cosmic waves of color",
        "Neon city lights",
        "Abstract flowing shapes",
        "Starlit sky panorama",
        "Vibrant energy burst",
    ];

    return Array.from({ length: count }, (_, i) => ({
        id: `scene-${i}`,
        time: i * 10,
        description: descriptions[i % descriptions.length],
        prompt: `${style} ${descriptions[i % descriptions.length]}`,
        imageUrl: null, // Will show placeholder gradient
        status: 'completed' as const,
    }));
};

// Sample videos
const videos: KaraokeVideo[] = [
    {
        id: 'video-1',
        userId: 'user-1',
        user: users[0],
        audioUrl: '',
        thumbnailUrl: null,
        title: 'Dancing Through the Night',
        lyrics: sampleLyrics1,
        scenes: generateDemoScenes(4, 'Cinematic'),
        duration: 35,
        viewCount: 1247,
        createdAt: Date.now() - 2 * 24 * 60 * 60 * 1000,
        genre: 'Pop',
    },
    {
        id: 'video-2',
        userId: 'user-2',
        user: users[1],
        audioUrl: '',
        thumbnailUrl: null,
        title: 'Rock Dreams',
        lyrics: sampleLyrics2,
        scenes: generateDemoScenes(3, 'Neon'),
        duration: 28,
        viewCount: 892,
        createdAt: Date.now() - 5 * 24 * 60 * 60 * 1000,
        genre: 'Rock',
    },
    {
        id: 'video-3',
        userId: 'user-3',
        user: users[2],
        audioUrl: '',
        thumbnailUrl: null,
        title: 'Soulful Journey',
        lyrics: sampleLyrics3,
        scenes: generateDemoScenes(4, 'Watercolor'),
        duration: 36,
        viewCount: 2341,
        createdAt: Date.now() - 1 * 24 * 60 * 60 * 1000,
        genre: 'Jazz',
    },
    {
        id: 'video-4',
        userId: 'user-1',
        user: users[0],
        audioUrl: '',
        thumbnailUrl: null,
        title: 'Midnight Vibes',
        lyrics: sampleLyrics1,
        scenes: generateDemoScenes(3, 'Cyberpunk'),
        duration: 32,
        viewCount: 567,
        createdAt: Date.now() - 7 * 24 * 60 * 60 * 1000,
        genre: 'Electronic',
    },
];

export const seedDatabase = async () => {
    try {
        const batch = writeBatch(db);

        // Add users
        users.forEach(user => {
            const userRef = doc(db, 'users', user.id);
            batch.set(userRef, user);
        });

        // Add videos
        videos.forEach(video => {
            const videoRef = doc(db, 'videos', video.id);
            batch.set(videoRef, video);
        });

        await batch.commit();
        console.log('Database seeded successfully!');
        return true;
    } catch (error) {
        console.error('Error seeding database:', error);
        return false;
    }
};
