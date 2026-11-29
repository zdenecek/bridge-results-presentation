import TournamentEntry from "@/model/TournamentEntry";

import axios from "axios";

export default class TournamentApi {

    private static url: string = import.meta.env.VITE_API_URL;

    public static getTournament(slug: string, fresh = false): Promise<TournamentEntry> {
        const cacheBuster = fresh ? `?cb=${Date.now()}` : "";
        return axios.get(this.url + "tournament/" + slug + cacheBuster).then((response) => {
            return new TournamentEntry(response.data);
        });
    }

    public static getTournaments(): Promise<TournamentEntry[]> {
        return axios.get(this.url + "tournaments" ).then((response) => {
            return response.data.map((tournament: any) => new TournamentEntry(tournament));
        });
    }

    public static createTournament(name: string, slug: string, data: any, key: string): Promise<number> {
        return axios.post(this.url + "tournament", {name, slug, data}, { headers: { "Apikey": key }}).then((response) => response.data.id);
    
    }

    public static deleteTournament(id: number, key: string): Promise<void> {
        return axios.delete(this.url + "tournament/" + id, { headers: { "Apikey": key }}).then(() => undefined);
    }

    public static transcribeSlip(image: string, mimeType: string, key: string): Promise<{ text: string, model: string }> {
        return axios.post(this.url + "transcribe-slip", { image, mimeType }, { headers: { "Apikey": key }, timeout: 180000 })
            .then((response) => response.data);
    }

    public static updateTournament(id: number, name: string, slug: string, data: any, key: string): Promise<void> {
        return axios.put(this.url + "tournament/" + id, {name, slug, data}, { headers: { "Apikey": key }}).then(() => undefined);
    }
}
