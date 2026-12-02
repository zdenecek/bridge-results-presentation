import { TcParticipant } from "./types";

/** The surnames of a pair's players; teams and pairs without players keep their name. */
export function tcSurnames(p: TcParticipant): string[] {
    const surnames = p.people.map((x) => x.last).filter(Boolean);
    return surnames.length >= 1 && surnames.length <= 2 ? surnames : [p.name];
}

/** "D. Russell – M. Táborský": initials and surnames, for the NS and EW columns. */
export function tcInitialsName(p: TcParticipant): string {
    const people = p.people.filter((x) => x.last);
    if (people.length < 1 || people.length > 2) return p.name;
    return people.map((x) => (x.first ? `${x.first[0]}. ` : "") + x.last).join(" – ");
}
