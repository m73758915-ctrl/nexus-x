/**
 * Every number the site says about itself, counted from the data it describes.
 *
 * A hand-typed count drifts the moment a tool or a section is added, and the
 * copy then contradicts the sidebar. Import these instead of writing a number
 * into a sentence: the sentence can never disagree with the app again.
 */
import { dictionaries } from "@/lib/i18n/dictionary";
import { pillarKeys, platformSections } from "@/lib/sections";
import { tools } from "@/lib/tools/registry";

/** Working tools, from the registry that renders them. */
export const toolCount = tools.length;

/** Platform sections, without the home entry, from the section list. */
export const sectionCount = platformSections.length;

/** The headline sections the home page shows as pillars. */
export const pillarCount = pillarKeys.length;

/** Languages, from the dictionaries that actually exist. */
export const languageCount = Object.keys(dictionaries).length;
