-- Keep invalid product values out of the database even if a writer bypasses the API.
ALTER TABLE "Product"
ADD CONSTRAINT "Product_stock_nonnegative_check" CHECK ("stock" >= 0),
ADD CONSTRAINT "Product_price_nonnegative_check" CHECK ("price" >= 0);
