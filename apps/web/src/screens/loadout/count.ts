/** Such as "1 copy of 1 item" or "3,000 copies of 25 items". */
export function copiesOfItems(copies: number, items: number): string {
	const copyText = copies === 1 ? '1 copy' : `${copies.toLocaleString('en')} copies`;
	const itemText = items === 1 ? '1 item' : `${items.toLocaleString('en')} items`;
	return `${copyText} of ${itemText}`;
}
