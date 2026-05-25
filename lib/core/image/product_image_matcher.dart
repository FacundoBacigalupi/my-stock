import 'dart:convert';
import 'dart:math' as math;

import '../../models/product.dart';
import '../../models/product_image.dart';
import '../../repositories/product_image_repository.dart';
import 'product_image_embedder.dart';

class ProductImageMatch {
  final Product product;
  final double score;

  const ProductImageMatch({required this.product, required this.score});
}

class ProductImageMatcher {
  // Minimum cosine similarity to consider a match (0–1).
  // Lowered from 0.70 to 0.65 to be more tolerant of distance/angle changes.
  static const _minScore = 0.65;

  final ProductImageRepository imageRepository;
  final ProductImageEmbedder embedder;

  const ProductImageMatcher({
    required this.imageRepository,
    required this.embedder,
  });

  /// Returns the best-matching product, or null if nothing meets the threshold.
  /// Checks ALL stored images per product (product_images table + imagePath).
  Future<ProductImageMatch?> findBest({
    required String imagePath,
    required List<Product> products,
  }) async {
    final target = await embedder.embed(imagePath);
    if (target.isEmpty) return null;

    ProductImageMatch? best;

    for (final product in products) {
      final vectors = <List<double>>[];

      // Additional images stored in product_images table (with embedding cache)
      final images = await imageRepository.getByProduct(product.id);
      for (final image in images) {
        final v = await _cachedEmbedding(image);
        if (v.isNotEmpty) vectors.add(v);
      }

      // Primary imagePath: only embed if not already covered in product_images
      if (product.imagePath != null) {
        final alreadyCovered =
            images.any((img) => img.path == product.imagePath);
        if (!alreadyCovered) {
          try {
            final v = await embedder.embed(product.imagePath!);
            if (v.isNotEmpty) vectors.add(v);
          } catch (_) {}
        }
      }

      // Pick the best score across all reference vectors for this product
      for (final v in vectors) {
        final score = _cosineSimilarity(target, v);
        if (best == null || score > best.score) {
          best = ProductImageMatch(product: product, score: score);
        }
      }
    }

    if (best == null || best.score < _minScore) return null;
    return best;
  }

  Future<List<double>> _cachedEmbedding(ProductImage image) async {
    final json = image.embeddingJson;
    if (json != null && json.isNotEmpty) {
      return _decode(json);
    }
    try {
      final v = await embedder.embed(image.path);
      if (v.isNotEmpty) {
        await imageRepository.updateEmbedding(image.id, jsonEncode(v));
      }
      return v;
    } catch (_) {
      return const [];
    }
  }

  List<double> _decode(String json) {
    try {
      final list = jsonDecode(json) as List;
      return list.map((e) => (e as num).toDouble()).toList();
    } catch (_) {
      return const [];
    }
  }

  double _cosineSimilarity(List<double> a, List<double> b) {
    if (a.length != b.length || a.isEmpty) return -1;
    var dot = 0.0;
    var normA = 0.0;
    var normB = 0.0;
    for (var i = 0; i < a.length; i++) {
      dot += a[i] * b[i];
      normA += a[i] * a[i];
      normB += b[i] * b[i];
    }
    if (normA == 0 || normB == 0) return -1;
    return dot / (math.sqrt(normA) * math.sqrt(normB));
  }
}
