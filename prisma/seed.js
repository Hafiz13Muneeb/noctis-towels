// Seed script — run with: npm run db:seed
import 'dotenv/config';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

// Placeholder imagery — replace with your own background-removed towel PNGs
// uploaded to Cloudinary by the admin panel.
const SAMPLES = [
  {
    title: 'Nebula Bath Sheet',
    price: 89.0,
    description:
      'Our flagship bath sheet, woven from 700 GSM Aegean cotton. Weightless to hold, impossibly plush against the skin, with a deep amethyst ombré that fades into obsidian.',
    material: '100% Aegean cotton · 700 GSM · jacquard weave',
    imageUrl:
      'https://images.unsplash.com/photo-1600185365483-26d7a4cc7519?w=900&q=80',
    isActive: true,
  },
  {
    title: 'Violet Void Hand Towel',
    price: 34.0,
    description:
      'A hand towel in near-black ultraviolet. Double-stitched hems and a satin brand tab, finished with an anti-pilling soft-touch treatment.',
    material: '100% long-staple cotton · 600 GSM · double-stitched hem',
    imageUrl:
      'https://images.unsplash.com/photo-1520696831835-c8917ac97b25?w=900&q=80',
    isActive: true,
  },
  {
    title: 'Orchid Rain Guest Towel',
    price: 22.0,
    description:
      'Compact, quick-drying, endlessly giftable. The orchid-dyed weave deepens after every wash, making it a towel that ages like a memory.',
    material: 'Turkish cotton blend · 500 GSM · reactive-dye weave',
    imageUrl:
      'https://images.unsplash.com/photo-1602143407151-7111542de6e8?w=900&q=80',
    isActive: true,
  },
  {
    title: 'Aurora Beach Throw',
    price: 64.0,
    description:
      'Oversized beach throw with a geometric jacquard born from city light grids. Sand-resistant, pool-ready, sculptural on a lounger.',
    material: '80% cotton / 20% recycled cotton · flat jacquard · sand-resistant',
    imageUrl:
      'https://images.unsplash.com/photo-1571781565036-d3f757415741?w=900&q=80',
    isActive: true,
  },
  {
    title: 'Eclipse Hooded Robe Towel',
    price: 112.0,
    description:
      'A hooded wrap-robe for after the bath. Heavy shawl collar, deep front pockets, and a silhouette engineered to fall like evening.',
    material: '100% combed cotton · 550 GSM · waffle-pile contrast',
    imageUrl:
      'https://images.unsplash.com/photo-1584568694244-14fbdf8eb1fa?w=900&q=80',
    isActive: true,
  },
  {
    title: 'Ion Face Discs (Set of 4)',
    price: 18.0,
    description:
      'Four dense facial discs in graduated purples. Tight low-lint pile designed for clean, precise drying — the finishing layer of the set.',
    material: '100% cotton · 900 GSM low-lint pile · set of 4',
    imageUrl:
      'https://images.unsplash.com/photo-1584990347449-a2d4c2c9d361?w=900&q=80',
    isActive: true,
  },
];

async function main() {
  const count = await prisma.product.count();
  if (count > 0) {
    console.log(`Seed skipped — database already has ${count} product(s).`);
    return;
  }
  for (const sample of SAMPLES) {
    await prisma.product.create({ data: sample });
  }
  console.log(`Seeded ${SAMPLES.length} products.`);
}

main()
  .catch((e) => {
    console.error('Seed failed:', e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
