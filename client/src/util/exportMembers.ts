import { strToU8, zipSync } from "fflate";
import { yearOfStudyLabel } from "../constants/signup";
import {
  getCurrentMembershipYear,
  type Member,
} from "../components/admin/MemberColumns";

const HEADERS = [
  "First name",
  "Last name",
  "Email",
  "Mobile number",
  "Gender",
  "University",
  "Student ID",
  "UPI",
  "Year of study",
  "Faculties",
  "Membership year",
  "Current member",
  "Admin",
  "Signed up by",
  "How they signed up",
  "KAC card number",
  "Joined",
];

export const memberRows = (members: Member[]): string[][] => {
  const currentYear = getCurrentMembershipYear();

  return members.map((member) => [
    member.firstName,
    member.lastName,
    member.email,
    member.mobileNumber,
    member.gender || member.pronouns || "",
    member.university ?? "",
    member.studentId ?? "",
    member.upi ?? "",
    yearOfStudyLabel(member.yearOfStudy),
    (member.faculties ?? []).join("; "),
    member.latestMembershipYear ? String(member.latestMembershipYear) : "",
    member.latestMembershipYear === currentYear ? "Yes" : "No",
    member.isAdmin ? "Yes" : "No",
    member.signedUpBy ?? "",
    member.signUpMethod ?? "",
    member.cardNumber ?? "",
    member.createdAt ? member.createdAt.slice(0, 10) : "",
  ]);
};

// A cell that starts with = + - or @ can run as a formula when the file is
// opened in Excel or Sheets, so it is marked as plain text.
const csvCell = (value: string) => {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

export const membersToCsv = (members: Member[]) =>
  // The leading mark makes Excel read names with accents correctly.
  "\uFEFF" +
  [HEADERS, ...memberRows(members)]
    .map((row) => row.map(csvCell).join(","))
    .join("\r\n") +
  "\r\n";

const xml = (value: string) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    // Control characters are not allowed in a spreadsheet file.
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "");

const columnName = (index: number) => {
  let name = "";
  for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) {
    name = String.fromCharCode(65 + ((n - 1) % 26)) + name;
  }
  return name;
};

// Every cell is stored as text (style 1 is the bold header), so long student
// numbers and leading zeros stay exactly as they are.
export const membersToXlsx = (members: Member[]) => {
  const rows = [HEADERS, ...memberRows(members)];
  const sheetRows = rows
    .map((row, rowIndex) => {
      const cells = row
        .map((value, columnIndex) =>
          value === ""
            ? ""
            : `<c r="${columnName(columnIndex)}${rowIndex + 1}" t="inlineStr"${
                rowIndex === 0 ? ' s="1"' : ""
              }><is><t xml:space="preserve">${xml(value)}</t></is></c>`
        )
        .join("");
      return `<row r="${rowIndex + 1}">${cells}</row>`;
    })
    .join("");
  const widths = HEADERS.map((header, index) => {
    const longest = rows.reduce(
      (max, row) => Math.max(max, row[index].length),
      header.length
    );
    return `<col min="${index + 1}" max="${index + 1}" width="${Math.min(
      Math.max(longest + 2, 10),
      40
    )}" customWidth="1"/>`;
  }).join("");
  const header = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  const ns = "http://schemas.openxmlformats.org/spreadsheetml/2006/main";
  const rel =
    "http://schemas.openxmlformats.org/officeDocument/2006/relationships";

  const files: Record<string, string> = {
    "[Content_Types].xml": `${header}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`,
    "_rels/.rels": `${header}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    "xl/workbook.xml": `${header}<workbook xmlns="${ns}" xmlns:r="${rel}"><sheets><sheet name="Members" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    "xl/_rels/workbook.xml.rels": `${header}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${rel}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${rel}/styles" Target="styles.xml"/></Relationships>`,
    "xl/styles.xml": `${header}<styleSheet xmlns="${ns}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`,
    "xl/worksheets/sheet1.xml": `${header}<worksheet xmlns="${ns}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${widths}</cols><sheetData>${sheetRows}</sheetData></worksheet>`,
  };

  const zipped = zipSync(
    Object.fromEntries(
      Object.entries(files).map(([name, content]) => [name, strToU8(content)])
    )
  );

  return new Blob([zipped as BlobPart], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
};

export const downloadBlob = (blob: Blob, filename: string) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

// The date on the person's own clock, not UTC.
export const exportFilename = (extension: "csv" | "xlsx") => {
  const now = new Date();
  const date = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("-");
  return `kac-members-${date}.${extension}`;
};

export const exportMembers = (members: Member[], format: "csv" | "xlsx") => {
  if (format === "csv") {
    downloadBlob(
      new Blob([membersToCsv(members)], { type: "text/csv;charset=utf-8" }),
      exportFilename("csv")
    );
  } else {
    downloadBlob(membersToXlsx(members), exportFilename("xlsx"));
  }
};
