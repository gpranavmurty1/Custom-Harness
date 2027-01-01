import type { MenuAnswer } from '../../../shared/answers.ts';
import { sql, type Reading } from '../../platform/database.ts';

/** The public file of the block Menu. U1 has four fixed dishes. U2 takes this over. */
export interface CurrentDish {
  dishId: string;
  name: string;
  price: number;
  canOrder: boolean;
}

export interface Menu {
  /** Contract C7. A dish that is unknown or off the menu comes back with `canOrder` no, never as an error. */
  currentDishes(reading: Reading, dishIds: readonly string[]): Promise<CurrentDish[]>;
  /** Groups in their order, with the dishes that are on the menu. */
  menu(reading: Reading): Promise<MenuAnswer>;
}

interface DishRow {
  dish_id: string;
  name: string;
  price: number;
  can_order: boolean;
}

export const createMenu = (): Menu => ({
  async currentDishes(reading, dishIds) {
    const rows = await reading.rows<DishRow>(sql`
      SELECT dish_id, name, price, on_menu AND NOT sold_out AS can_order
      FROM dish WHERE dish_id = ANY(${dishIds}::text[])`);
    const found = new Map(rows.map((row) => [row.dish_id, row]));
    return dishIds.map((dishId) => {
      const dish = found.get(dishId);
      return {
        dishId,
        name: dish?.name ?? '',
        price: dish?.price ?? 0,
        canOrder: dish?.can_order ?? false,
      };
    });
  },

  async menu(reading) {
    const rows = await reading.rows<
      DishRow & { group_id: string; group_name: string; description: string | null }
    >(sql`
      SELECT dish_group.dish_group_id AS group_id, dish_group.name AS group_name,
             dish_id, dish.name, description, price, NOT sold_out AS can_order
      FROM dish JOIN dish_group USING (dish_group_id)
      WHERE on_menu ORDER BY dish_group.position, dish_group.dish_group_id, dish.name, dish_id`);
    const groups = new Map<string, MenuAnswer['groups'][number]>();
    for (const row of rows) {
      const group = groups.get(row.group_id) ?? {
        dishGroupId: row.group_id,
        name: row.group_name,
        dishes: [],
      };
      groups.set(row.group_id, group);
      group.dishes.push({
        dishId: row.dish_id,
        name: row.name,
        ...(row.description === null ? {} : { description: row.description }),
        price: row.price,
        canOrder: row.can_order,
      });
    }
    return { groups: [...groups.values()] };
  },
});
