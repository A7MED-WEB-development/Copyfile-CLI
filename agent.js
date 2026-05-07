const fs     = require("fs");
const path   = require("path");
const zlib   = require("zlib");
const stream = require("stream");
const { log, error } = require("./utils/logger");

const VERSION = "1.0.0";

const HELP = `
v${VERSION}                          

  USAGE:  node agent.js <command> [args]

  COMMANDS:
    drop   <file> <text>    Create/overwrite a file with text
    peek   <file>           Read and print a file's contents
    add    <file> <text>    Append text to an existing file
    shred  <file>           Delete a file permanently
    clone  <src>  <dest>    Copy a file using streams
    seal   <file>           Compress a file to .gz using Gzip

  FLAGS:
    -h, --help              Show this help message
    -v, --version           Show version number

`;

async function drop(filename, content) {
  if (!filename || !content) {
    error("Usage: node agent.js drop <file> <text>");
    return;
  }
  const filePath = path.resolve(filename);
  await fs.promises.writeFile(filePath, content, "utf8");
  log(`Dropped: ${filePath}`);
}


async function peek(filename) {
  if (!filename) {
    error("Usage: node agent.js peek <file>");
    return;
  }
  const filePath = path.resolve(filename);
  try {
    const content = await fs.promises.readFile(filePath, "utf8");
    log(`Peeking at ${filePath}`);
    console.log("\n" + "─".repeat(44));
    console.log(content);
    console.log("─".repeat(44) + "\n");
  } catch (err) {
    if (err.code === "ENOENT") {
      error(`File not found: ${filePath}`);
    } else {
      error(err.message);
    }
  }
}


async function add(filename, content) {
  if (!filename || !content) {
    error("Usage: node agent.js add <file> <text>");
    return;
  }
  const filePath = path.resolve(filename);
  try {
    await fs.promises.appendFile(filePath, "\n" + content, "utf8");
    log(`Appended to: ${filePath}`);
  } catch (err) {
    error(err.message);
  }
}


async function shred(filename) {
  if (!filename) {
    error("Usage: node agent.js shred <file>");
    return;
  }
  const filePath = path.resolve(filename);
  try {
    await fs.promises.unlink(filePath);
    log(`Shredded: ${filePath}`);
  } catch (err) {
    if (err.code === "ENOENT") {
      error(`File not found: ${filePath}`);
    } else {
      error(err.message);
    }
  }
}


function clone(src, dest) {
  if (!src || !dest) {
    error("Usage: node agent.js clone <src> <dest>");
    return;
  }
  const srcPath  = path.resolve(src);
  const destPath = path.resolve(dest);

  const readStream  = fs.createReadStream(srcPath);
  const writeStream = fs.createWriteStream(destPath);

  readStream.on("error", (err) => error(`Read error: ${err.message}`));
  writeStream.on("error", (err) => error(`Write error: ${err.message}`));

  readStream.pipe(writeStream);

  writeStream.on("finish", () => {
    log(`Cloned: ${srcPath} → ${destPath}`);
  });
}


function seal(filename) {
  if (!filename) {
    error("Usage: node agent.js seal <file>");
    return;
  }
  const inputPath  = path.resolve(filename);
  const outputPath = inputPath + ".gz";

  const readStream  = fs.createReadStream(inputPath);
  const writeStream = fs.createWriteStream(outputPath);
  const gzip        = zlib.createGzip();

  stream.pipeline(readStream, gzip, writeStream, (err) => {
    if (err) {
      error(`Seal failed: ${err.message}`);
    } else {
      log(`Sealed: ${inputPath} → ${outputPath}`);
    }
  });
}

(async () => {
  const [, , command, arg1, ...rest] = process.argv;
  const arg2 = rest.join(" ");

  try {
    if (!command || command === "-h" || command === "--help") {
      console.log(HELP);
      return;
    }

    if (command === "-v" || command === "--version") {
      console.log(`agent-quest v${VERSION}`);
      return;
    }

    if (command === "drop")  { await drop(arg1, arg2);  return; }
    if (command === "peek")  { await peek(arg1);         return; }
    if (command === "add")   { await add(arg1, arg2);    return; }
    if (command === "shred") { await shred(arg1);        return; }

    if (command === "clone") { clone(arg1, rest[0]);     return; }
    if (command === "seal")  { seal(arg1);               return; }

    error(`Unknown command: "${command}"`);
    console.log(`       Run: node agent.js -h  for help\n`);

  } catch (err) {
    error(`Unexpected error: ${err.message}`);
  }
})();
