/**
 * Photographs made for the slides of a course about one community, one for each slide that has a picture. `who` is the
 * community every person in the photograph belongs to: a course about a community shows only its own people, in the
 * setting its slide is about (program owner, 2026-12-23). course-kit.mjs stops a build that breaks this.
 *
 * `heads` is where each person's head is, hair and all: [left, right, top, bottom] as shares of the photograph, as in
 * photos.mjs. The files are in public/learning-media/communities/<folder>/, 2560 by 1440.
 */
const SIZE = { shape: 16 / 9, width: 2560, height: 1440 };
const made = (folder, who) => (name, alt, heads) => [name, { id: `pic${name.replace(/[^a-z0-9]/g, "")}`.slice(0, 16), src: `/learning-media/communities/${folder}/${name}.webp`, alt, heads, who, ...SIZE }];

const black = made("african-american", "Black");

export const COMMUNITY_PHOTOS = Object.fromEntries([
  black("aa-cover", "A Black grandfather, two women and a little girl laugh together on the front steps of their house on a summer evening.", [[0.356, 0.413, 0.34, 0.483], [0.467, 0.531, 0.326, 0.486], [0.558, 0.618, 0.317, 0.482], [0.578, 0.634, 0.449, 0.591]]),
  black("aa-denise", "A Black woman in a wheelchair holds a small recorder and talks with her aunt at a kitchen table.", [[0.256, 0.382, 0.062, 0.442], [0.63, 0.777, 0.078, 0.429]]),
  black("aa-album", "A Black grandmother shows her granddaughter old family photographs in an album.", [[0.317, 0.467, 0.026, 0.432], [0.536, 0.689, 0.074, 0.424]]),
  black("aa-many", "Four Black Minnesotans of different ages and backgrounds talk over coffee at a community center table.", [[0.126, 0.245, 0.157, 0.464], [0.317, 0.419, 0.192, 0.444], [0.598, 0.707, 0.167, 0.439], [0.753, 0.855, 0.142, 0.466]]),
  black("aa-dinner", "A Black family shares Sunday dinner around the table while snow falls outside.", [[0.088, 0.179, 0.246, 0.555], [0.216, 0.302, 0.233, 0.468], [0.458, 0.54, 0.259, 0.467], [0.7, 0.777, 0.263, 0.475], [0.764, 0.84, 0.499, 0.713], [0.822, 0.909, 0.243, 0.551]]),
]);
