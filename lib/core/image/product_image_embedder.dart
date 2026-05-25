import 'dart:io';
import 'dart:math' as math;
import 'dart:typed_data';

import 'package:image/image.dart' as img;
import 'package:tflite_flutter/tflite_flutter.dart';

class ProductImageEmbedder {
  static const modelAsset = 'assets/models/mobilenet_v3_small.tflite';

  Interpreter? _interpreter;

  Future<List<double>> embed(String imagePath) async {
    final interpreter = await _getInterpreter();
    final inputTensor = interpreter.getInputTensor(0);
    final outputTensor = interpreter.getOutputTensor(0);
    final inputShape = inputTensor.shape;
    final outputShape = outputTensor.shape;

    final input = _buildInput(
      imagePath: imagePath,
      shape: inputShape,
      type: inputTensor.type,
    );
    final output = _buildOutput(outputShape, outputTensor.type);

    interpreter.run(input, output);
    final values = _flattenOutput(output, outputTensor);
    return _l2Normalize(values);
  }

  Future<Interpreter> _getInterpreter() async {
    final current = _interpreter;
    if (current != null) return current;

    final options = InterpreterOptions()..threads = 2;
    final created = await Interpreter.fromAsset(modelAsset, options: options);
    _interpreter = created;
    return created;
  }

  Object _buildInput({
    required String imagePath,
    required List<int> shape,
    required TensorType type,
  }) {
    if (shape.length != 4) {
      throw StateError('Unsupported model input shape: $shape');
    }

    final height = shape[1];
    final width = shape[2];
    final channels = shape[3];
    if (channels != 3) {
      throw StateError('Unsupported channel count: $channels');
    }

    final bytes = File(imagePath).readAsBytesSync();
    final decoded = img.decodeImage(bytes);
    if (decoded == null) {
      throw StateError('Could not decode image: $imagePath');
    }

    final square = _centerCrop(decoded);
    final resized = img.copyResize(square, width: width, height: height);

    if (type == TensorType.uint8 ||
        type == TensorType.int8 ||
        type == TensorType.int32) {
      return [
        List.generate(
          height,
          (y) => List.generate(width, (x) {
            final pixel = resized.getPixel(x, y);
            final r = pixel.r.toInt();
            final g = pixel.g.toInt();
            final b = pixel.b.toInt();
            if (type == TensorType.int8) return [r - 128, g - 128, b - 128];
            return [r, g, b];
          }),
        ),
      ];
    }

    return [
      List.generate(
        height,
        (y) => List.generate(width, (x) {
          final pixel = resized.getPixel(x, y);
          return [
            pixel.r / 127.5 - 1.0,
            pixel.g / 127.5 - 1.0,
            pixel.b / 127.5 - 1.0,
          ];
        }),
      ),
    ];
  }

  img.Image _centerCrop(img.Image source) {
    final size = math.min(source.width, source.height);
    return img.copyCrop(
      source,
      x: ((source.width - size) / 2).round(),
      y: ((source.height - size) / 2).round(),
      width: size,
      height: size,
    );
  }

  Object _buildOutput(List<int> shape, TensorType type) {
    final length = shape.fold<int>(1, (total, value) => total * value);
    final flat = type == TensorType.float32 || type == TensorType.float64
        ? Float32List(length)
        : Int32List(length);
    return _reshapeOutput(flat, shape);
  }

  Object _reshapeOutput(Object flat, List<int> shape) {
    if (shape.length == 1) return flat;
    if (shape.length == 2) {
      final cols = shape[1];
      if (flat is Float32List) {
        return List.generate(
          shape[0],
          (i) => List<double>.generate(cols, (j) => flat[i * cols + j]),
        );
      }
      final ints = flat as Int32List;
      return List.generate(
        shape[0],
        (i) => List<int>.generate(cols, (j) => ints[i * cols + j]),
      );
    }

    return List.filled(shape.first, _reshapeOutput(flat, shape.sublist(1)));
  }

  List<double> _flattenOutput(Object output, Tensor outputTensor) {
    final values = <double>[];
    void visit(Object? value) {
      if (value is Iterable) {
        for (final item in value) {
          visit(item);
        }
      } else if (value is num) {
        values.add(value.toDouble());
      }
    }

    visit(output);
    if (outputTensor.type == TensorType.uint8 ||
        outputTensor.type == TensorType.int8) {
      final params = outputTensor.params;
      return values
          .map((value) => (value - params.zeroPoint) * params.scale)
          .toList();
    }
    return values;
  }

  List<double> _l2Normalize(List<double> values) {
    if (values.isEmpty) return const [];
    final norm = math.sqrt(
      values.fold<double>(0, (sum, value) => sum + value * value),
    );
    if (norm == 0) return values;
    return values.map((value) => value / norm).toList();
  }
}
