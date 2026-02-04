// eslint-disable
import fs from 'fs';
import archiver from 'archiver';
import path from 'path';

// Define the output path
const outputPath = path.join('dist', 'package_v1.0.0.zip');

// Create a file to stream archive data to.
const output = fs.createWriteStream(outputPath);
const archive = archiver('zip', {
    zlib: { level: 9 } // Sets the compression level.
});

output.on('close', function () {
    console.log(archive.pointer() + ' total bytes');
    console.log('archiver has been finalized and the output file descriptor has closed.');
});

archive.on('warning', function (err) {
    if (err.code !== 'ENOENT') {
        throw err;
    }
});

archive.on('error', function (err) {
    throw err;
});

archive.pipe(output);


archive.directory('build', false);


archive.finalize();
