# Photo search

![Flow](images/photo-search.svg)

1. Center square crop and resize to the model's input size.
2. MobileNet V3 Small (TFLite, 2 threads) returns a vector that is L2-normalized.
3. It is compared by cosine similarity against every photo of every product.
4. The best result is returned if it reaches `_minScore = 0.65`.

Vectors are cached in `product_images.embedding_json`. If the model changes, that cache must be cleared.
