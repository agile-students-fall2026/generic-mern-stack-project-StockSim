// glossary terms for the Learn section
const glossaryTerms = [
  {
    id: 'stock',
    term: 'Stock',
    definition: 'A share of ownership in a company. When you buy stock, you own a small piece of that business.',
  },
  {
    id: 'etf',
    term: 'ETF',
    definition: 'An exchange-traded fund. It holds many stocks or other investments in one package you can buy and sell.',
  },
  {
    id: 'dividend',
    term: 'Dividend',
    definition: 'Money a company pays to shareholders from its profits. Not every company pays dividends.',
  },
  {
    id: 'portfolio',
    term: 'Portfolio',
    definition: 'The collection of investments you own, such as stocks, ETFs, and cash.',
  },
  {
    id: 'market-order',
    term: 'Market Order',
    definition: 'An order to buy or sell right away at the best available price.',
  },
  {
    id: 'volatility',
    term: 'Volatility',
    definition: 'How much and how quickly a price moves up and down. Higher volatility means bigger swings.',
  },
  {
    id: 'return',
    term: 'Return',
    definition: 'How much an investment has gained or lost compared with what you paid for it.',
  },
  {
    id: 'share',
    term: 'Share',
    definition: 'One unit of stock in a company. Owning more shares means you own more of the company.',
  },
  {
    id: 'ticker',
    term: 'Ticker',
    definition: 'The short letter code for a stock. Apple uses the ticker AAPL.',
  },
  {
    id: 'broker',
    term: 'Broker',
    definition: 'A company that lets you buy and sell stocks and other investments.',
  },
  {
    id: 'bid',
    term: 'Bid',
    definition: 'The highest price a buyer is willing to pay for a stock right now.',
  },
  {
    id: 'ask',
    term: 'Ask',
    definition: 'The lowest price a seller will take for a stock right now.',
  },
  {
    id: 'bull-market',
    term: 'Bull Market',
    definition: 'A time when stock prices are mostly going up.',
  },
  {
    id: 'bear-market',
    term: 'Bear Market',
    definition: 'A time when stock prices are mostly going down.',
  },
  {
    id: 'diversification',
    term: 'Diversification',
    definition: 'Spreading your money across different investments so one loss does not hurt as much.',
  },
  {
    id: 'index',
    term: 'Index',
    definition: 'A list that tracks how a group of stocks is doing. The S&P 500 is an index.',
  },
  {
    id: 'bond',
    term: 'Bond',
    definition: 'A loan you give to a company or the government. They pay you interest and pay the money back later.',
  },
  {
    id: 'limit-order',
    term: 'Limit Order',
    definition: 'An order to buy or sell only at a price you choose, or a better one.',
  },
  {
    id: 'shareholder',
    term: 'Shareholder',
    definition: 'A person who owns shares in a company.',
  },
  {
    id: 'risk',
    term: 'Risk',
    definition: 'The chance that an investment loses money or does not grow the way you hoped.',
  },
]

// only the terms whose name contains the search text
function filterTerms(terms, search) {
  const matches = []
  const query = String(search || '').toLowerCase()

  for (let index = 0; index < terms.length; index++) {
    const item = terms[index]
    if (query && item.term.toLowerCase().indexOf(query) === -1) {
      continue
    }
    matches.push(item)
  }

  return matches
}

// used when the app is not connected to the database
function getGlossaryTerms(search) {
  return filterTerms(glossaryTerms, search)
}

export { glossaryTerms, filterTerms, getGlossaryTerms }
