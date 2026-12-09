#!/usr/bin/env node
// Sets the document properties of the résumé PDF in place (`node scripts/pdf-meta.mjs`). Run by hand after the
// résumé is replaced; the output is committed and the build does not run this. Page content is never touched.
//  - Title, Author, Subject: what a browser tab and a PDF viewer show instead of the file name.
//  - Lang: en-US, for screen readers.
//  - PageMode UseNone: opens without the bookmarks sidebar (the LaTeX export asked for /UseOutlines).
// Creator, Producer and the dates already in the file are kept.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { PDFDocument, PDFName, PDFString } from "pdf-lib";

const FILE = join(resolve(dirname(fileURLToPath(import.meta.url)), ".."), "public", "Abhay_Kumar_Resume.pdf");

const doc = await PDFDocument.load(readFileSync(FILE), { updateMetadata: false });
const producer = doc.getProducer();
const creator = doc.getCreator();
const created = doc.getCreationDate();

doc.setTitle("Abhay Kumar, Résumé", { showInWindowTitleBar: true });
doc.setAuthor("Abhay Kumar");
doc.setSubject("Résumé");
if (producer) doc.setProducer(producer);
if (creator) doc.setCreator(creator);
if (created) doc.setCreationDate(created);
doc.catalog.set(PDFName.of("Lang"), PDFString.of("en-US"));
doc.catalog.set(PDFName.of("PageMode"), PDFName.of("UseNone"));

writeFileSync(FILE, await doc.save({ useObjectStreams: false }));
console.log("wrote document properties to public/Abhay_Kumar_Resume.pdf");
