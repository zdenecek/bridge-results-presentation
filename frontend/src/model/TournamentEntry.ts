

export default class TournamentEntry {
    name: string;
    slug: string;
    id: number;
    /** Slug of the cycle this one continues, listed without the data. */
    previous?: string;
    data?: any;

    constructor(obj: any) {
        const { name, slug, data, id, previous } = obj;
        this.name = name;
        this.slug = slug;
        this.id = id;
        this.data = data;
        this.previous = previous ?? data?.previous ?? undefined;
    }
}