/** The SCORM 1.2 manifest: one course, one item that opens index.html, and every file in the package. */

/** Everything XML 1.0 does not allow in a document: control characters but tab and the line ends, halves of a pair, U+FFFE and U+FFFF. */
const NOT_XML = /[^\u0009\u000a\u000d\u0020-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]/gu;

/**
 * Text as it goes into XML: the five characters XML reads as markup are written out, and a character XML does not
 * allow at all is left out. Such a character cannot be written in XML in any form, and one of them in a course's
 * title would make a manifest no learning system can read.
 */
export const escapeXml = (value: string) => value.replace(NOT_XML, "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** The format's own definition files. They sit beside the manifest, as SCORM 1.2 asks. */
export const SCORM_DEFINITIONS = ["adlcp_rootv1p2.xsd", "ims_xml.xsd", "imscp_rootv1p1p2.xsd"] as const;

/** A title in the manifest holds at most this many characters; a longer course title is cut here. */
export const TITLE_LIMIT = 200;

export function manifest({ id, title, files }: { id: string; title: string; files: string[] }): string {
  const name = escapeXml([...title].slice(0, TITLE_LIMIT).join(""));
  return `<?xml version="1.0" encoding="UTF-8"?>
<manifest identifier="course-${id}" version="1.0"
  xmlns="http://www.imsproject.org/xsd/imscp_rootv1p1p2"
  xmlns:adlcp="http://www.adlnet.org/xsd/adlcp_rootv1p2"
  xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
  xsi:schemaLocation="http://www.imsproject.org/xsd/imscp_rootv1p1p2 imscp_rootv1p1p2.xsd http://www.adlnet.org/xsd/adlcp_rootv1p2 adlcp_rootv1p2.xsd">
  <metadata>
    <schema>ADL SCORM</schema>
    <schemaversion>1.2</schemaversion>
  </metadata>
  <organizations default="organization">
    <organization identifier="organization">
      <title>${name}</title>
      <item identifier="item" identifierref="resource" isvisible="true">
        <title>${name}</title>
      </item>
    </organization>
  </organizations>
  <resources>
    <resource identifier="resource" type="webcontent" adlcp:scormtype="sco" href="index.html">
${files.map(file => `      <file href="${escapeXml(file)}"/>`).join("\n")}
    </resource>
  </resources>
</manifest>
`;
}
