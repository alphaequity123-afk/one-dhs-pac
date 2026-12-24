/**
 * The plan of the Native American Minnesotans course. The page is short on purpose: the program does not write its own
 * account of Native people or cultures, and nothing is added here (owner rule). Only the Toolkit's link is new.
 */
export const course = { id: "nativeamerican", slug: "native-american-minnesotans", minutes: 5, pictures: [], community: "Dakota and Ojibwe" };

/**
 * The photograph for each slide that has one, by the slide's title. Every person in them is of the community the course
 * is about, in a setting that fits the slide (program owner, 2026-12-23). A slide not named here is drawn without one.
 */
export const shots = {
  "Native American Minnesotans": "na-center",
};
export const welcome = [];
export const parts = [];
export const close = { name: "Tribal relations and consultation", slides: [
  { title: "Tribal relations and consultation", see: ["We defer to the Office of Indian Affairs and the responsible Department of Human Services offices."], as: "photo", more: ["Tribal relations and consultation"] },
] };
export const bare = true;
