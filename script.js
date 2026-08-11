/* ============================================================
   ELEMENTS
============================================================ */

const dropZone =
    document.getElementById("dropZone");

const fileInput =
    document.getElementById("fileInput");

const browseBtn =
    document.getElementById("browseBtn");

const fileInfo =
    document.getElementById("fileInfo");

const fileName =
    document.getElementById("fileName");

const fileSize =
    document.getElementById("fileSize");

const removeFileBtn =
    document.getElementById("removeFileBtn");

const uploadBtn =
    document.getElementById("uploadBtn");

const uploadStatus =
    document.getElementById("uploadStatus");

const questionSection =
    document.getElementById("questionSection");

const activeDocument =
    document.getElementById("activeDocument");

const questionInput =
    document.getElementById("questionInput");

const questionCount =
    document.getElementById("questionCount");

const askBtn =
    document.getElementById("askBtn");

const loading =
    document.getElementById("loading");

const errorBox =
    document.getElementById("errorBox");

const answerSection =
    document.getElementById("answerSection");

const displayQuestion =
    document.getElementById("displayQuestion");

const answerText =
    document.getElementById("answerText");

const confidenceBadge =
    document.getElementById("confidenceBadge");

const evidenceText =
    document.getElementById("evidenceText");

const copyAnswerBtn =
    document.getElementById("copyAnswerBtn");

const askAnotherBtn =
    document.getElementById("askAnotherBtn");

const clearBtn =
    document.getElementById("clearBtn");


/* ============================================================
   VARIABLES
============================================================ */

let selectedFile = null;

let uploaded = false;


/* ============================================================
   FILE INPUT
============================================================ */

browseBtn.addEventListener(
    "click",
    () => {

        fileInput.click();

    }
);


fileInput.addEventListener(
    "change",
    () => {

        if (fileInput.files.length > 0) {

            handleFile(
                fileInput.files[0]
            );

        }

    }
);


/* ============================================================
   HANDLE FILE
============================================================ */

function handleFile(file) {

    hideError();


    /* --------------------------------------------------------
       FILE TYPE
    -------------------------------------------------------- */

    if (
        !file.name
            .toLowerCase()
            .endsWith(".txt")
    ) {

        showError(
            "Only .txt files are supported."
        );

        resetFile();

        return;

    }


    /* --------------------------------------------------------
       FILE SIZE
    -------------------------------------------------------- */

    const maxSize =
        2 * 1024 * 1024;


    if (file.size > maxSize) {

        showError(
            "File is too large. Please choose a file smaller than 2 MB."
        );

        resetFile();

        return;

    }


    selectedFile = file;


    /* --------------------------------------------------------
       DISPLAY FILE
    -------------------------------------------------------- */

    fileName.textContent =
        file.name;


    fileSize.textContent =
        formatFileSize(
            file.size
        );


    fileInfo.classList.remove(
        "hidden"
    );


    uploadBtn.disabled =
        false;


    uploadStatus.classList.add(
        "hidden"
    );

}


/* ============================================================
   FORMAT FILE SIZE
============================================================ */

function formatFileSize(bytes) {

    if (bytes < 1024) {

        return `${bytes} bytes`;

    }


    if (bytes < 1024 * 1024) {

        return `${(
            bytes / 1024
        ).toFixed(1)} KB`;

    }


    return `${(
        bytes / (1024 * 1024)
    ).toFixed(1)} MB`;

}


/* ============================================================
   DRAG & DROP
============================================================ */

dropZone.addEventListener(
    "dragover",
    event => {

        event.preventDefault();

        dropZone.classList.add(
            "dragover"
        );

    }
);


dropZone.addEventListener(
    "dragleave",
    () => {

        dropZone.classList.remove(
            "dragover"
        );

    }
);


dropZone.addEventListener(
    "drop",
    event => {

        event.preventDefault();

        dropZone.classList.remove(
            "dragover"
        );


        const files =
            event.dataTransfer.files;


        if (files.length > 0) {

            handleFile(
                files[0]
            );

        }

    }
);


/* ============================================================
   UPLOAD DOCUMENT
============================================================ */

uploadBtn.addEventListener(
    "click",
    async () => {

        if (!selectedFile) {

            showError(
                "Please choose a document first."
            );

            return;

        }


        hideError();

        uploadBtn.disabled =
            true;

        uploadBtn.textContent =
            "Uploading...";


        const formData =
            new FormData();


        formData.append(
            "file",
            selectedFile
        );


        try {

            const response =
                await fetch(
                    "/upload",
                    {

                        method: "POST",

                        body: formData

                    }
                );


            if (!response.ok) {

                throw new Error(
                    `Upload failed with HTTP ${response.status}.`
                );

            }


            const result =
                await response.json();


            if (!result.success) {

                throw new Error(
                    result.error ||
                    "Unable to upload document."
                );

            }


            uploaded = true;


            /* ------------------------------------------------
               STATUS
            ------------------------------------------------ */

            showUploadStatus(
                result.message +
                (
                    result.warning
                        ? ` ${result.warning}`
                        : ""
                ),
                "success"
            );


            /* ------------------------------------------------
               ENABLE QUESTION SECTION
            ------------------------------------------------ */

            activeDocument.textContent =
                result.filename;


            questionSection.classList.remove(
                "disabled-section"
            );


            questionInput.disabled =
                false;


            askBtn.disabled =
                false;


            /* ------------------------------------------------
               SCROLL
            ------------------------------------------------ */

            setTimeout(
                () => {

                    questionSection.scrollIntoView({

                        behavior: "smooth",

                        block: "center"

                    });

                },
                300
            );


        } catch (error) {

            console.error(
                error
            );

            showError(
                error.message ||
                "Could not upload the document."
            );

        } finally {

            uploadBtn.disabled =
                false;

            uploadBtn.textContent =
                "📤 Upload Document";

        }

    }
);


/* ============================================================
   QUESTION CHARACTER COUNTER
============================================================ */

questionInput.addEventListener(
    "input",
    () => {

        questionCount.textContent =
            `${questionInput.value.length} / 3000`;

    }
);


/* ============================================================
   QUICK QUESTIONS
============================================================ */

document
    .querySelectorAll(".quick-btn")
    .forEach(button => {

        button.addEventListener(
            "click",
            () => {

                if (!uploaded) {

                    return;

                }


                questionInput.value =
                    button.dataset.question;


                questionCount.textContent =
                    `${questionInput.value.length} / 3000`;


                questionInput.focus();

            }
        );

    });


/* ============================================================
   ASK AI
============================================================ */

askBtn.addEventListener(
    "click",
    askQuestion
);


questionInput.addEventListener(
    "keydown",
    event => {

        if (
            event.key === "Enter" &&
            event.ctrlKey
        ) {

            askQuestion();

        }

    }
);


/* ============================================================
   ASK QUESTION FUNCTION
============================================================ */

async function askQuestion() {

    hideError();


    if (!uploaded) {

        showError(
            "Please upload a document first."
        );

        return;

    }


    const question =
        questionInput.value.trim();


    if (!question) {

        showError(
            "Please enter a question."
        );

        questionInput.focus();

        return;

    }


    if (question.length > 3000) {

        showError(
            "Question cannot exceed 3000 characters."
        );

        return;

    }


    /* --------------------------------------------------------
       LOADING
    -------------------------------------------------------- */

    setLoading(
        true
    );


    answerSection.classList.add(
        "hidden"
    );


    const formData =
        new FormData();


    formData.append(
        "question",
        question
    );


    try {

        const response =
            await fetch(
                "/ask",
                {

                    method: "POST",

                    body: formData

                }
            );


        if (!response.ok) {

            throw new Error(
                `Server error: HTTP ${response.status}`
            );

        }


        const result =
            await response.json();


        if (!result.success) {

            throw new Error(
                result.error ||
                "The AI could not answer your question."
            );

        }


        displayAnswer(
            question,
            result.data
        );


    } catch (error) {

        console.error(
            error
        );


        showError(
            error.message ||
            "Something went wrong. Please try again."
        );

    } finally {

        setLoading(
            false
        );

    }

}


/* ============================================================
   DISPLAY ANSWER
============================================================ */

function displayAnswer(
    question,
    data
) {

    displayQuestion.textContent =
        question;


    answerText.textContent =
        data.answer ||
        "No answer was returned.";


    evidenceText.textContent =
        data.evidence ||
        "No supporting evidence was provided.";


    /* --------------------------------------------------------
       CONFIDENCE
    -------------------------------------------------------- */

    const confidence =
        data.confidence ||
        "Medium";


    confidenceBadge.textContent =
        `${confidence} Confidence`;


    /* --------------------------------------------------------
       CONFIDENCE STYLE
    -------------------------------------------------------- */

    confidenceBadge.classList.remove(
        "high",
        "medium",
        "low"
    );


    confidenceBadge.classList.add(
        confidence.toLowerCase()
    );


    /* --------------------------------------------------------
       SHOW ANSWER
    -------------------------------------------------------- */

    answerSection.classList.remove(
        "hidden"
    );


    /* --------------------------------------------------------
       SCROLL
    -------------------------------------------------------- */

    setTimeout(
        () => {

            answerSection.scrollIntoView({

                behavior: "smooth",

                block: "start"

            });

        },
        100
    );

}


/* ============================================================
   COPY ANSWER
============================================================ */

copyAnswerBtn.addEventListener(
    "click",
    async () => {

        const text =
            `Question:

${displayQuestion.textContent}

Answer:

${answerText.textContent}

Supporting Evidence:

${evidenceText.textContent}`;


        try {

            await navigator.clipboard.writeText(
                text
            );


            const oldText =
                copyAnswerBtn.textContent;


            copyAnswerBtn.textContent =
                "✅ Copied!";


            setTimeout(
                () => {

                    copyAnswerBtn.textContent =
                        oldText;

                },
                2000
            );


        } catch (error) {

            showError(
                "Could not copy the answer."
            );

        }

    }
);


/* ============================================================
   ASK ANOTHER QUESTION
============================================================ */

askAnotherBtn.addEventListener(
    "click",
    () => {

        answerSection.classList.add(
            "hidden"
        );


        questionInput.value =
            "";


        questionCount.textContent =
            "0 / 3000";


        questionInput.focus();


        questionSection.scrollIntoView({

            behavior: "smooth",

            block: "center"

        });

    }
);


/* ============================================================
   REMOVE SELECTED FILE
============================================================ */

removeFileBtn.addEventListener(
    "click",
    () => {

        resetFile();

    }
);


/* ============================================================
   RESET FILE
============================================================ */

function resetFile() {

    selectedFile =
        null;


    uploaded =
        false;


    fileInput.value =
        "";


    fileInfo.classList.add(
        "hidden"
    );


    uploadBtn.disabled =
        true;


    activeDocument.textContent =
        "No document uploaded";


    questionSection.classList.add(
        "disabled-section"
    );


    questionInput.disabled =
        true;


    askBtn.disabled =
        true;


    questionInput.value =
        "";


    questionCount.textContent =
        "0 / 3000";


    answerSection.classList.add(
        "hidden"
    );


    uploadStatus.classList.add(
        "hidden"
    );

}


/* ============================================================
   CLEAR EVERYTHING
============================================================ */

clearBtn.addEventListener(
    "click",
    async () => {

        try {

            await fetch(
                "/clear",
                {
                    method: "POST"
                }
            );

        } catch (error) {

            console.error(
                error
            );

        }


        resetFile();

        hideError();


        window.scrollTo({

            top: 0,

            behavior: "smooth"

        });

    }
);


/* ============================================================
   UPLOAD STATUS
============================================================ */

function showUploadStatus(
    message,
    type
) {

    uploadStatus.textContent =
        message;


    uploadStatus.className =
        `status ${type}`;

}


/* ============================================================
   ERROR
============================================================ */

function showError(
    message
) {

    errorBox.textContent =
        message;


    errorBox.classList.remove(
        "hidden"
    );


    errorBox.scrollIntoView({

        behavior: "smooth",

        block: "center"

    });

}


function hideError() {

    errorBox.textContent =
        "";


    errorBox.classList.add(
        "hidden"
    );

}


/* ============================================================
   LOADING
============================================================ */

function setLoading(
    status
) {

    if (status) {

        loading.classList.remove(
            "hidden"
        );


        askBtn.disabled =
            true;


        askBtn.textContent =
            "Analyzing...";

    } else {

        loading.classList.add(
            "hidden"
        );


        askBtn.disabled =
            !uploaded;


        askBtn.textContent =
            "🤖 Ask AI";

    }

}