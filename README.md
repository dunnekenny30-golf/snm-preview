Sales N More — production-track static site (Design B / Modern Charcoal). Open index.html.

Rebuild after editing the spreadsheet or product data:
```
python scripts/build_cms_csvs.py      # rebuilds cms-import/*.csv + data.js from the xlsx
python scripts/build_product_pages.py # regenerates preview/product/*/index.html from data.js
```
