const STARTING_CASH = 10000

// return % = (cash + what was paid for the stocks still owned - starting cash) / starting cash
export async function returnPercentFor(holdingStore, userId) {
  let total = await holdingStore.cash(userId)
  const holdings = await holdingStore.list(userId)
  for (let index = 0; index < holdings.length; index++) {
    total = total + holdings[index].shares * holdings[index].averagePrice
  }
  return ((total - STARTING_CASH) / STARTING_CASH) * 100
}
