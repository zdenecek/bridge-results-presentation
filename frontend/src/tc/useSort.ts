import { computed, ref } from "vue";

export type SortValue = number | string | undefined;
export type SortDir = "asc" | "desc";

/**
 * Sorting a table by any of its columns. The first click sorts numbers from the highest and text
 * alphabetically, the second click reverses it, the third goes back to the table's own order.
 * Rows without a value stay at the bottom either way.
 */
export function useSort<T>(rows: () => T[], columns: Record<string, (row: T) => SortValue>) {
    const column = ref<string>();
    const dir = ref<SortDir>("desc");

    const sorted = computed(() => {
        const list = rows();
        const key = column.value ? columns[column.value] : undefined;
        if (!key) return list;
        const sign = dir.value === "asc" ? 1 : -1;
        return list
            .map((row, index) => ({ row, index, value: key(row) }))
            .sort((a, b) => {
                if (a.value === undefined || b.value === undefined) {
                    return a.value === b.value ? a.index - b.index : a.value === undefined ? 1 : -1;
                }
                const order = typeof a.value === "string" || typeof b.value === "string"
                    ? String(a.value).localeCompare(String(b.value), "cs")
                    : a.value - b.value;
                return order * sign || a.index - b.index;
            })
            .map((r) => r.row);
    });

    function toggle(name: string) {
        const key = columns[name];
        if (!key) return;
        const first: SortDir = typeof rows().map(key).find((v) => v !== undefined) === "string" ? "asc" : "desc";
        if (column.value !== name) {
            column.value = name;
            dir.value = first;
        } else if (dir.value === first) {
            dir.value = first === "asc" ? "desc" : "asc";
        } else {
            column.value = undefined;
        }
    }

    function state(name: string): SortDir | undefined {
        return column.value === name ? dir.value : undefined;
    }

    return { sorted, toggle, state };
}

export type Sort = Pick<ReturnType<typeof useSort>, "toggle" | "state">;
