import 'dotenv/config';
import { MediaType, PrismaClient, ProgressStatus, Role } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();
const seedEnvironment = process.env.NODE_ENV ?? 'development';

function seedValue(name: string, fallback: string) {
  return process.env[name]?.trim() || fallback;
}

async function main() {
  if (seedEnvironment === 'production') {
    throw new Error('Refusing to run the synthetic demo seed with NODE_ENV=production');
  }

  const demoEmail = seedValue('SEED_DEMO_EMAIL', 'demo@lesola.local').toLowerCase();
  const demoPassword = seedValue('SEED_DEMO_PASSWORD', 'password123');
  const adminEmail = seedValue('SEED_ADMIN_EMAIL', 'admin@lesola.local').toLowerCase();
  const adminPassword = seedValue('SEED_ADMIN_PASSWORD', 'admin12345');

  const [demoUser, adminUser] = await Promise.all([
    prisma.user.upsert({
      where: { email: demoEmail },
      update: {},
      create: {
        email: demoEmail,
        displayName: 'Lesola Demo',
        bio: 'A fictional member account for local portfolio walkthroughs.',
        interests: ['independent media', 'soft science fiction', 'community archives'],
        passwordHash: await bcrypt.hash(demoPassword, 12),
        emailVerifiedAt: new Date(),
        role: Role.USER
      }
    }),
    prisma.user.upsert({
      where: { email: adminEmail },
      update: {},
      create: {
        email: adminEmail,
        displayName: 'Demo Curator',
        bio: 'A fictional administrator used only by the local demo seed.',
        interests: ['catalog design', 'editorial collections'],
        passwordHash: await bcrypt.hash(adminPassword, 12),
        emailVerifiedAt: new Date(),
        role: Role.ADMIN
      }
    })
  ]);

  const [generalCategory, recommendationsCategory] = await Promise.all([
    prisma.forumCategory.upsert({
      where: { name: 'General' },
      update: { description: 'Open discussion for the synthetic demo community.' },
      create: {
        name: 'General',
        description: 'Open discussion for the synthetic demo community.'
      }
    }),
    prisma.forumCategory.upsert({
      where: { name: 'Recommendations' },
      update: { description: 'Share fictional books, music, films, and games from the demo catalog.' },
      create: {
        name: 'Recommendations',
        description: 'Share fictional books, music, films, and games from the demo catalog.'
      }
    })
  ]);

  const mediaSeeds = [
    {
      slug: 'the-moonlit-archive',
      type: MediaType.BOOK,
      title: 'The Moonlit Archive',
      creator: 'Avery Rowan',
      description: 'Two archivists uncover a correspondence that changes how their coastal city remembers its past.',
      coverImageUrl: '/demo-covers/moonlit-archive.svg',
      externalUrl: 'https://example.com/demo/the-moonlit-archive',
      releaseYear: 2024,
      country: 'Canada',
      prominence: 'Main',
      tags: ['literary-fiction', 'mystery'],
      representationTags: ['wlw'],
      toneTags: ['reflective', 'hopeful'],
      whereToWatch: [] as string[]
    },
    {
      slug: 'the-glass-orchard',
      type: MediaType.MOVIE,
      title: 'The Glass Orchard',
      creator: 'Mina Vale',
      description: 'A botanist returns home to save a family greenhouse and reconnects with the friend she left behind.',
      coverImageUrl: '/demo-covers/glass-orchard.svg',
      externalUrl: 'https://example.com/demo/the-glass-orchard',
      releaseYear: 2025,
      runtimeMinutes: 104,
      country: 'New Zealand',
      prominence: 'Protagonist',
      tags: ['drama', 'romance'],
      representationTags: ['wlw'],
      toneTags: ['tender', 'lush'],
      whereToWatch: ['https://example.com/watch/the-glass-orchard']
    },
    {
      slug: 'signal-at-blue-hour',
      type: MediaType.MUSIC,
      title: 'Signal at Blue Hour',
      creator: 'June Static',
      description: 'A fictional dream-pop record about missed trains, chosen family, and finding a frequency that feels like home.',
      coverImageUrl: '/demo-covers/blue-hour.svg',
      externalUrl: 'https://example.com/demo/signal-at-blue-hour',
      releaseYear: 2026,
      country: 'United Kingdom',
      prominence: 'Main',
      tags: ['dream-pop', 'album'],
      representationTags: ['queer'],
      toneTags: ['dreamy', 'yearning'],
      whereToWatch: ['https://example.com/listen/signal-at-blue-hour']
    },
    {
      slug: 'tidebound',
      type: MediaType.GAME,
      title: 'Tidebound',
      creator: 'Lantern Fox Studio',
      description: 'A narrative exploration game about charting an island, restoring its lighthouse, and learning what the sea has kept.',
      coverImageUrl: null,
      externalUrl: 'https://example.com/demo/tidebound',
      releaseYear: 2023,
      country: 'Ireland',
      prominence: 'Main',
      tags: ['adventure', 'indie-game'],
      representationTags: ['wlw'],
      toneTags: ['atmospheric', 'gentle'],
      whereToWatch: [] as string[]
    }
  ];

  const mediaBySlug = new Map<string, { id: string }>();
  for (const media of mediaSeeds) {
    const item = await prisma.mediaItem.upsert({
      where: { slug: media.slug },
      update: media,
      create: media
    });
    mediaBySlug.set(media.slug, item);
  }

  const moonlitArchive = mediaBySlug.get('the-moonlit-archive');
  const glassOrchard = mediaBySlug.get('the-glass-orchard');
  const blueHour = mediaBySlug.get('signal-at-blue-hour');
  if (!moonlitArchive || !glassOrchard || !blueHour) {
    throw new Error('Synthetic media seed did not return the expected records');
  }

  await prisma.rating.upsert({
    where: {
      userId_mediaItemId: {
        userId: demoUser.id,
        mediaItemId: moonlitArchive.id
      }
    },
    update: { score: 5 },
    create: {
      userId: demoUser.id,
      mediaItemId: moonlitArchive.id,
      score: 5
    }
  });

  await prisma.review.upsert({
    where: {
      userId_mediaItemId: {
        userId: demoUser.id,
        mediaItemId: moonlitArchive.id
      }
    },
    update: { body: 'The archive mystery gives every quiet conversation a second meaning.' },
    create: {
      userId: demoUser.id,
      mediaItemId: moonlitArchive.id,
      body: 'The archive mystery gives every quiet conversation a second meaning.'
    }
  });

  await prisma.bookmark.upsert({
    where: {
      userId_mediaItemId: {
        userId: demoUser.id,
        mediaItemId: glassOrchard.id
      }
    },
    update: { status: ProgressStatus.WANT_TO_START },
    create: {
      userId: demoUser.id,
      mediaItemId: glassOrchard.id,
      status: ProgressStatus.WANT_TO_START
    }
  });

  const demoList = await prisma.list.upsert({
    where: {
      userId_name: {
        userId: demoUser.id,
        name: 'Quiet worlds'
      }
    },
    update: {
      description: 'Fictional stories with atmosphere, intimacy, and room to breathe.',
      isPublic: true
    },
    create: {
      userId: demoUser.id,
      name: 'Quiet worlds',
      description: 'Fictional stories with atmosphere, intimacy, and room to breathe.',
      isPublic: true
    }
  });

  for (const [sortOrder, mediaItemId] of [moonlitArchive.id, glassOrchard.id].entries()) {
    await prisma.listItem.upsert({
      where: {
        listId_mediaItemId: {
          listId: demoList.id,
          mediaItemId
        }
      },
      update: { sortOrder },
      create: {
        listId: demoList.id,
        mediaItemId,
        sortOrder
      }
    });
  }

  const collection = await prisma.collection.upsert({
    where: { slug: 'after-the-rain' },
    update: {
      title: 'After the Rain',
      description: 'Three fictional works about returning, rebuilding, and noticing what changed while you were away.',
      status: 'published',
      sortOrder: 1
    },
    create: {
      slug: 'after-the-rain',
      title: 'After the Rain',
      description: 'Three fictional works about returning, rebuilding, and noticing what changed while you were away.',
      status: 'published',
      sortOrder: 1
    }
  });

  const collectionItems = [
    {
      mediaItemId: moonlitArchive.id,
      note: 'The collection opens in a salt-air archive where private letters become a public history. Its patient mystery establishes the theme of looking again at a place you thought you knew.',
      sortOrder: 0
    },
    {
      mediaItemId: glassOrchard.id,
      note: 'A neglected greenhouse turns repair into a language of its own. This second selection shifts the article from memory toward the difficult work of making a future together.',
      sortOrder: 1
    },
    {
      mediaItemId: blueHour.id,
      note: 'The closing album carries the same ideas into sound: distance, return, and the small signals people use to find one another after dark.',
      sortOrder: 2
    }
  ];

  for (const item of collectionItems) {
    await prisma.collectionItem.upsert({
      where: {
        collectionId_mediaItemId: {
          collectionId: collection.id,
          mediaItemId: item.mediaItemId
        }
      },
      update: {
        note: item.note,
        sortOrder: item.sortOrder
      },
      create: {
        collectionId: collection.id,
        ...item
      }
    });
  }

  await prisma.newsPost.upsert({
    where: { slug: 'building-a-community-catalog' },
    update: {
      title: 'Building a community catalog',
      summary: 'A fictional editorial note about review-first contributions.',
      body: 'A useful community catalog needs more than a large number of records. It needs visible provenance, corrections that preserve trust, and interfaces that make careful contribution easier than careless contribution.\n\nThis synthetic article exists to exercise the editorial reader and latest-article carousel in the public portfolio snapshot.',
      sourceName: 'LESOLA demo',
      sourceUrl: 'https://example.com/demo/building-a-community-catalog',
      imageUrl: '/demo-covers/blue-hour.svg',
      status: 'published'
    },
    create: {
      slug: 'building-a-community-catalog',
      title: 'Building a community catalog',
      summary: 'A fictional editorial note about review-first contributions.',
      body: 'A useful community catalog needs more than a large number of records. It needs visible provenance, corrections that preserve trust, and interfaces that make careful contribution easier than careless contribution.\n\nThis synthetic article exists to exercise the editorial reader and latest-article carousel in the public portfolio snapshot.',
      sourceName: 'LESOLA demo',
      sourceUrl: 'https://example.com/demo/building-a-community-catalog',
      imageUrl: '/demo-covers/blue-hour.svg',
      status: 'published'
    }
  });

  const existingPost = await prisma.forumPost.findFirst({
    where: {
      title: 'What makes a collection feel like an article?',
      authorId: demoUser.id,
      categoryId: generalCategory.id
    }
  });
  if (!existingPost) {
    await prisma.forumPost.create({
      data: {
        title: 'What makes a collection feel like an article?',
        body: 'For me it is the connective writing: each item should advance an idea instead of only filling a shelf.',
        authorId: demoUser.id,
        categoryId: generalCategory.id
      }
    });
  }

  await prisma.groupFollow.upsert({
    where: {
      userId_categoryId: {
        userId: demoUser.id,
        categoryId: recommendationsCategory.id
      }
    },
    update: {},
    create: {
      userId: demoUser.id,
      categoryId: recommendationsCategory.id
    }
  });

  console.log(`Synthetic demo data ready for ${demoUser.email} and ${adminUser.email}.`);
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
